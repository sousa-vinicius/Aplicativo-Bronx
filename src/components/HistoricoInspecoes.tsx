import { useMemo, useState } from "react"
import type { Inspecao } from "../types"
import { FLEET } from "../constants"
import { CATALOGO } from "../lib/inspecaoCatalogo"
import { naoConformes, segundaDaSemana } from "../lib/inspecaoApi"
import { rotuloLiberacao, rotuloSituacao, rotuloAprovacao } from "../lib/inspecaoExport"
import { type Periodo, intervalo, dentro, rotuloPeriodo, porMes, agrupar, opcoes, chavePessoa, mapaNomes, dataLocal } from "../lib/relatorio"
import { Cartao, Indicador, BarrasHorizontais, Colunas, BarraDividida, num } from "./charts"
import { Seletor, FiltroPeriodo, Chip } from "./filtros"
import { InspecaoLista } from "./InspecaoLista"

// Dias de trabalho (segunda a sábado) entre duas datas AAAA-MM-DD, inclusive.
function diasUteis(de: string, ate: string) {
  if (!de || !ate || de > ate) return 0
  const [y1, m1, d1] = de.split("-").map(Number)
  const [y2, m2, d2] = ate.split("-").map(Number)
  const ini = new Date(y1, m1 - 1, d1)
  const fim = new Date(y2, m2 - 1, d2)
  let n = 0
  for (const x = new Date(ini); x <= fim; x.setDate(x.getDate() + 1)) if (x.getDay() !== 0) n++
  return n
}

function semanasEntre(de: string, ate: string) {
  if (!de || !ate || de > ate) return 0
  const [y1, m1, d1] = segundaDaSemana(new Date(de + "T12:00:00")).split("-").map(Number)
  const [y2, m2, d2] = segundaDaSemana(new Date(ate + "T12:00:00")).split("-").map(Number)
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / (7 * 864e5)) + 1
}

const pct = (a: number, b: number) => (b ? `${Math.min(100, Math.round((a / b) * 100))}%` : "—")

export function HistoricoInspecoes({ tipo, registros, podeExcluir, onExcluir, onDecidir }: {
  tipo: Inspecao["tipo"]
  registros: Inspecao[]
  podeExcluir: boolean
  onExcluir: (id: string) => void
  onDecidir?: (id: string, d: "aprovado" | "devolvido", comentario: string) => Promise<void>
}) {
  const [periodo, setPeriodo] = useState<Periodo>("30")
  const [de, setDe] = useState("")
  const [ate, setAte] = useState("")
  const [veiculo, setVeiculo] = useState("")
  const [pessoa, setPessoa] = useState("")
  const [status, setStatus] = useState("")
  const [soNc, setSoNc] = useState("")

  const nomes = useMemo(() => mapaNomes(registros.map((r) => r.responsavel)), [registros])
  const nomeDe = (r: Inspecao) => nomes.get(chavePessoa(r.responsavel)) ?? r.responsavel
  const intv = intervalo(periodo, de, ate)

  const filtrados = registros.filter((r) =>
    dentro(r.data, intv) &&
    (!veiculo || r.vehicle === veiculo) &&
    (!pessoa || chavePessoa(r.responsavel) === pessoa) &&
    (!status || (tipo === "diario" ? r.liberacao === status : r.aprovacao === status)) &&
    (!soNc || (soNc === "nc" ? r.totalNc > 0 : soNc === "seg" ? r.ncSeguranca > 0 : r.totalNc === 0)),
  )

  // ── Indicadores
  const hoje = dataLocal(new Date().toISOString())
  const primeira = registros.length ? dataLocal(registros[registros.length - 1].data) : hoje
  const inicioPeriodo = intv.de && intv.de > primeira ? intv.de : primeira
  const fimPeriodo = intv.ate && intv.ate < hoje ? intv.ate : hoje
  const nVeiculos = veiculo ? 1 : FLEET.length
  const validos = tipo === "semanal" ? filtrados.filter((r) => r.aprovacao !== "devolvido") : filtrados
  const realizados = tipo === "diario"
    ? new Set(validos.map((r) => `${r.vehicle}|${dataLocal(r.data)}`)).size
    : new Set(validos.map((r) => `${r.vehicle}|${r.semanaInicio}`)).size
  const esperados = tipo === "diario" ? diasUteis(inicioPeriodo, fimPeriodo) * nVeiculos : semanasEntre(inicioPeriodo, fimPeriodo) * nVeiculos
  const comNc = filtrados.filter((r) => r.totalNc > 0)
  const ncSeg = filtrados.reduce((a, r) => a + r.ncSeguranca, 0)
  const liberados = filtrados.filter((r) => r.liberacao === "sim" || r.liberacao === "restricao").length
  const pendAbertas = filtrados.flatMap((r) => r.pendencias).filter((p) => p.status !== "Concluída").length

  const kmPorVeiculo = agrupar(filtrados, (r) => r.vehicle).map((p) => {
    const kms = filtrados.filter((r) => r.vehicle === p.label).map((r) => r.km)
    return { label: p.label, value: kms.length > 1 ? Math.max(...kms) - Math.min(...kms) : 0 }
  }).sort((a, b) => b.value - a.value)
  const kmTotal = kmPorVeiculo.reduce((a, p) => a + p.value, 0)

  const ncPorItem = agrupar(filtrados.flatMap((r) => naoConformes(r)), (n) => n.texto)
  const ncPorSecao = CATALOGO[tipo].map((s) => ({
    label: s.titulo,
    value: filtrados.reduce((a, r) => a + s.itens.filter((i) => r.itens[i.codigo]?.r === "NC").length, 0),
  })).sort((a, b) => b.value - a.value)

  const pessoaOps = [...nomes.entries()].map(([k, v]) => ({ value: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
  const chavePorNome = (nome: string) => [...nomes.entries()].find(([, v]) => v === nome)?.[0] ?? ""
  const statusOps = tipo === "diario"
    ? [{ value: "sim", label: "Liberado" }, { value: "restricao", label: "Com restrição" }, { value: "nao", label: "Não liberado" }]
    : [{ value: "pendente", label: "Aguardando aprovação" }, { value: "aprovado", label: "Aprovado" }, { value: "devolvido", label: "Devolvido" }]
  const rotuloStatus = statusOps.find((o) => o.value === status)?.label ?? ""
  const rotuloNc = soNc === "nc" ? "Com NC" : soNc === "seg" ? "Com NC de segurança" : soNc === "ok" ? "Sem NC" : ""
  const label = [rotuloPeriodo(periodo, intv), veiculo, pessoa ? nomes.get(pessoa) : "", rotuloStatus, rotuloNc].filter(Boolean).join(" · ")
  const algumFiltro = veiculo || pessoa || status || soNc

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <FiltroPeriodo periodo={periodo} setPeriodo={setPeriodo} de={de} setDe={setDe} ate={ate} setAte={setAte} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Seletor label="Veículo" value={veiculo} onChange={setVeiculo} todos="Todos" opcoes={opcoes(registros.map((r) => r.vehicle)).map((v) => ({ value: v, label: v }))} />
          <Seletor label={tipo === "diario" ? "Conferente" : "Responsável"} value={pessoa} onChange={setPessoa} todos="Todos" opcoes={pessoaOps} />
          <Seletor label={tipo === "diario" ? "Liberação" : "Aprovação"} value={status} onChange={setStatus} todos="Todas" opcoes={statusOps} />
          <Seletor label="Não conformidades" value={soNc} onChange={setSoNc} todos="Todas" opcoes={[{ value: "nc", label: "Com NC" }, { value: "seg", label: "Com NC de segurança" }, { value: "ok", label: "Sem NC" }]} />
        </div>
        {algumFiltro && (
          <div className="flex flex-wrap items-center gap-2">
            {veiculo && <Chip texto={veiculo} onLimpar={() => setVeiculo("")} />}
            {pessoa && <Chip texto={nomes.get(pessoa) ?? pessoa} onLimpar={() => setPessoa("")} />}
            {status && <Chip texto={rotuloStatus} onLimpar={() => setStatus("")} />}
            {soNc && <Chip texto={rotuloNc} onLimpar={() => setSoNc("")} />}
            <button type="button" onClick={() => { setVeiculo(""); setPessoa(""); setStatus(""); setSoNc("") }} className="text-xs font-semibold text-slate-400 hover:text-slate-700">Limpar tudo</button>
          </div>
        )}
      </div>

      {tipo === "diario" ? (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Indicador valor={num(filtrados.length)} rotulo="Checklists diários" detalhe={rotuloPeriodo(periodo, intv)} />
          <Indicador valor={pct(realizados, esperados)} rotulo="Realizados" detalhe={`${realizados} de ${esperados} (seg. a sáb.)`} />
          <Indicador valor={pct(liberados, filtrados.length)} rotulo="Disponibilidade" detalhe="liberados, com ou sem restrição" />
          <Indicador valor={pct(comNc.length, filtrados.length)} rotulo="Com não conformidade" detalhe={`${comNc.length} checklists · ${ncSeg} NC de segurança`} />
          <Indicador valor={`${num(kmTotal)} km`} rotulo="Rodados no período" detalhe="pelas leituras do painel" />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Indicador valor={num(filtrados.length)} rotulo="Checklists semanais" detalhe={rotuloPeriodo(periodo, intv)} />
          <Indicador valor={pct(realizados, esperados)} rotulo="Realizados" detalhe={`${realizados} de ${esperados} veículo-semanas`} />
          <Indicador valor={num(filtrados.filter((r) => r.aprovacao === "pendente").length)} rotulo="Aguardando aprovação"
            detalhe={`${filtrados.filter((r) => r.aprovacao === "aprovado").length} aprovados · ${filtrados.filter((r) => r.aprovacao === "devolvido").length} devolvidos`} />
          <Indicador valor={pct(comNc.length, filtrados.length)} rotulo="Com não conformidade" detalhe={`${filtrados.reduce((a, r) => a + r.totalNc, 0)} itens NC`} />
          <Indicador valor={num(pendAbertas)} rotulo="Pendências não concluídas" />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Checklists por mês" subtitulo="Últimos 12 meses do filtro" className="lg:col-span-2">
          <Colunas dados={porMes(filtrados, (r) => r.data).map((p) => ({ ...p, detalhe: "checklists" }))} />
        </Cartao>
        <Cartao titulo="Itens com mais não conformidades" subtitulo="Quantas vezes cada item foi marcado NC">
          <BarrasHorizontais dados={ncPorItem} limite={10} />
        </Cartao>
        <Cartao titulo="Não conformidades por seção">
          <BarrasHorizontais dados={ncPorSecao.filter((s) => s.value > 0)} />
        </Cartao>
        {tipo === "diario" ? (
          <>
            <Cartao titulo="Liberação do veículo" subtitulo="Resposta de 'Veículo liberado para utilização?'">
              <BarrasHorizontais dados={agrupar(filtrados, (r) => rotuloLiberacao(r.liberacao))} />
            </Cartao>
            <Cartao titulo="Km rodados por veículo" subtitulo="Maior menos menor leitura no período">
              <BarrasHorizontais dados={kmPorVeiculo} unidade=" km" />
            </Cartao>
          </>
        ) : (
          <>
            <Cartao titulo="Situação geral do veículo">
              <BarrasHorizontais dados={agrupar(filtrados, (r) => rotuloSituacao(r.situacao))} />
            </Cartao>
            <Cartao titulo="Aprovação">
              <BarraDividida
                a={{ label: "Aprovado", value: filtrados.filter((r) => r.aprovacao === "aprovado").length }}
                b={{ label: "Pendente ou devolvido", value: filtrados.filter((r) => r.aprovacao !== "aprovado").length }}
              />
            </Cartao>
          </>
        )}
        <Cartao titulo="Checklists por veículo" subtitulo="Clique para filtrar">
          <BarrasHorizontais dados={agrupar(filtrados, (r) => r.vehicle)} onSelect={(v) => setVeiculo(veiculo === v ? "" : v)} selecionado={veiculo} />
        </Cartao>
        <Cartao titulo={tipo === "diario" ? "Checklists por conferente" : "Checklists por responsável"} subtitulo="Clique para filtrar">
          <BarrasHorizontais
            dados={agrupar(filtrados, nomeDe)}
            limite={8}
            onSelect={(n) => { const k = chavePorNome(n); setPessoa(pessoa === k ? "" : k) }}
            selecionado={pessoa ? nomes.get(pessoa) : undefined}
          />
        </Cartao>
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-800 mb-3">Registros</h3>
        <InspecaoLista
          key={label}
          lista={filtrados}
          tipo={tipo}
          rotulo={label}
          onDelete={podeExcluir ? onExcluir : undefined}
          onDecidir={onDecidir}
        />
      </div>
    </div>
  )
}

export { rotuloAprovacao }
