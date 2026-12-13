import { useEffect, useMemo, useState } from "react"
import type { Checklist, FleetRecord, GlpRecord, Inspecao } from "./types"
import { useAuth, permissoes } from "./lib/auth"
import { fetchFrotaRecords, deleteFrotaRecord, mensagemErroFrota } from "./lib/frotaApi"
import { fetchGlpRecords, updateGlpStatus, deleteGlpSolicitacao } from "./lib/glpApi"
import { Historico } from "./components/Historico"
import { GlpHistorico } from "./components/GlpHistorico"
import { ChecklistLista } from "./components/ChecklistLista"
import { fetchChecklists, deleteChecklist, problemas } from "./lib/checklistApi"
import { fetchInspecoes, deleteInspecao, decidirSemanal } from "./lib/inspecaoApi"
import { HistoricoInspecoes } from "./components/HistoricoInspecoes"
import { inputCls } from "./components/ui"
import { Cartao, Indicador, BarrasHorizontais, Colunas, BarraDividida, num } from "./components/charts"
import {
  PERIODOS, type Periodo, intervalo, dentro, rotuloPeriodo, porMes, agrupar, opcoes,
  chavePessoa, mapaNomes, dataLocal,
} from "./lib/relatorio"
import { PageHeader } from "./components/Shell"
import { Seletor, FiltroPeriodo, Chip } from "./components/filtros"

export type TipoHistorico = "frota" | "gas" | "checklist"

// ─── Frota ───────────────────────────────────────────────────────────────────

function HistoricoFrota({ registros, podeExcluir, onExcluir }: {
  registros: FleetRecord[]
  podeExcluir: boolean
  onExcluir: (id: string) => void
}) {
  const [periodo, setPeriodo] = useState<Periodo>("30")
  const [de, setDe] = useState("")
  const [ate, setAte] = useState("")
  const [veiculo, setVeiculo] = useState("")
  const [pessoa, setPessoa] = useState("")
  const [condicao, setCondicao] = useState("")
  const [busca, setBusca] = useState("")

  const nomes = useMemo(() => mapaNomes(registros.map((r) => r.driver)), [registros])
  const nomeDe = (r: FleetRecord) => nomes.get(chavePessoa(r.driver)) ?? r.driver
  const intv = intervalo(periodo, de, ate)

  const filtrados = registros.filter((r) =>
    dentro(r.departureTime, intv) &&
    (!veiculo || r.vehicle === veiculo) &&
    (!pessoa || chavePessoa(r.driver) === pessoa) &&
    (!condicao || r.returnCondition === condicao) &&
    (!busca || `${r.driver} ${r.vehicle} ${r.route} ${r.observations} ${r.returnObservations ?? ""}`.toLowerCase().includes(busca.toLowerCase())),
  )

  const devolvidos = filtrados.filter((r) => r.returnTime)
  const horas = devolvidos
    .map((r) => (new Date(r.returnTime!).getTime() - new Date(r.departureTime).getTime()) / 36e5)
    .filter((h) => h >= 0 && h < 48) // ignora registros com horário trocado ou esquecidos abertos por dias
  const mediaHoras = horas.length ? horas.reduce((a, h) => a + h, 0) / horas.length : 0
  const sujos = devolvidos.filter((r) => r.returnCondition === "Sujo").length
  const emCampo = filtrados.filter((r) => r.status === "ativo").length
  const nPessoas = new Set(filtrados.map((r) => chavePessoa(r.driver))).size

  const porVeiculo = agrupar(filtrados, (r) => r.vehicle)
  const porPessoa = agrupar(filtrados, nomeDe)
  const tempoPorVeiculo = agrupar(
    devolvidos.filter((r) => {
      const h = (new Date(r.returnTime!).getTime() - new Date(r.departureTime).getTime()) / 36e5
      return h >= 0 && h < 48
    }),
    (r) => r.vehicle,
    (r) => (new Date(r.returnTime!).getTime() - new Date(r.departureTime).getTime()) / 36e5,
  ).map((p) => {
    const n = porVeiculo.find((v) => v.label === p.label)?.value || 1
    return { label: p.label, value: Math.round((p.value / n) * 10) / 10 }
  }).sort((a, b) => b.value - a.value)

  const pessoaOps = [...nomes.entries()].map(([k, v]) => ({ value: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
  const label = [rotuloPeriodo(periodo, intv), veiculo || "Todos os veículos", pessoa ? nomes.get(pessoa) : "", condicao].filter(Boolean).join(" · ")
  const algumFiltro = veiculo || pessoa || condicao || busca

  const chavePorNome = (nome: string) => [...nomes.entries()].find(([, v]) => v === nome)?.[0] ?? ""

  return (
    <div className="space-y-5">
      {/* Filtros — uma faixa acima dos gráficos */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <FiltroPeriodo periodo={periodo} setPeriodo={setPeriodo} de={de} setDe={setDe} ate={ate} setAte={setAte} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Seletor label="Veículo" value={veiculo} onChange={setVeiculo} todos="Todos" opcoes={opcoes(registros.map((r) => r.vehicle)).map((v) => ({ value: v, label: v }))} />
          <Seletor label="Pessoa" value={pessoa} onChange={setPessoa} todos="Todas" opcoes={pessoaOps} />
          <Seletor label="Condição na devolução" value={condicao} onChange={setCondicao} todos="Todas" opcoes={[{ value: "Limpo", label: "Limpo" }, { value: "Sujo", label: "Sujo" }]} />
          <label className="block col-span-2 lg:col-span-1">
            <span className="block text-xs font-semibold text-slate-500 mb-1">Buscar</span>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Rota, observação..." className={`${inputCls} py-2.5 text-sm`} />
          </label>
        </div>
        {algumFiltro && (
          <div className="flex flex-wrap items-center gap-2">
            {veiculo && <Chip texto={veiculo} onLimpar={() => setVeiculo("")} />}
            {pessoa && <Chip texto={nomes.get(pessoa) ?? pessoa} onLimpar={() => setPessoa("")} />}
            {condicao && <Chip texto={condicao} onLimpar={() => setCondicao("")} />}
            {busca && <Chip texto={`"${busca}"`} onLimpar={() => setBusca("")} />}
            <button type="button" onClick={() => { setVeiculo(""); setPessoa(""); setCondicao(""); setBusca("") }} className="text-xs font-semibold text-slate-400 hover:text-slate-700">
              Limpar tudo
            </button>
          </div>
        )}
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Indicador valor={num(filtrados.length)} rotulo="Saídas" detalhe={rotuloPeriodo(periodo, intv)} />
        <Indicador valor={num(nPessoas)} rotulo="Pessoas" />
        <Indicador valor={horas.length ? `${num(mediaHoras)} h` : "—"} rotulo="Tempo médio fora" detalhe="por saída" />
        <Indicador valor={devolvidos.length ? `${Math.round((sujos / devolvidos.length) * 100)}%` : "—"} rotulo="Voltaram sujos" detalhe={`${sujos} de ${devolvidos.length}`} />
        <Indicador valor={num(emCampo)} rotulo="Em campo agora" />
      </div>

      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Saídas por mês" subtitulo="Últimos 12 meses do filtro" className="lg:col-span-2">
          <Colunas dados={porMes(filtrados, (r) => r.departureTime).map((p) => ({ ...p, detalhe: "saídas" }))} />
        </Cartao>
        <Cartao titulo="Saídas por veículo" subtitulo="Clique para filtrar">
          <BarrasHorizontais dados={porVeiculo} onSelect={(v) => setVeiculo(veiculo === v ? "" : v)} selecionado={veiculo} />
        </Cartao>
        <Cartao titulo="Saídas por pessoa" subtitulo="Clique para filtrar">
          <BarrasHorizontais
            dados={porPessoa}
            limite={8}
            onSelect={(n) => { const k = chavePorNome(n); setPessoa(pessoa === k ? "" : k) }}
            selecionado={pessoa ? nomes.get(pessoa) : undefined}
          />
        </Cartao>
        <Cartao titulo="Tempo médio fora por veículo" subtitulo="Horas entre a saída e a devolução">
          <BarrasHorizontais dados={tempoPorVeiculo} unidade=" h" />
        </Cartao>
        <Cartao titulo="Condição na devolução">
          <BarraDividida
            a={{ label: "Limpo", value: devolvidos.filter((r) => r.returnCondition === "Limpo").length }}
            b={{ label: "Sujo", value: sujos }}
          />
          <div className="mt-6">
            <div className="text-xs font-semibold text-slate-500 mb-2">Voltaram sujos, por pessoa</div>
            <BarrasHorizontais dados={agrupar(devolvidos.filter((r) => r.returnCondition === "Sujo"), nomeDe)} limite={5} />
          </div>
        </Cartao>
      </div>

      {/* Registros */}
      <div>
        <h3 className="text-sm font-bold text-slate-800 mb-3">Registros</h3>
        <Historico
          key={label}
          embedded
          records={filtrados}
          externalLabel={label}
          externalFilters={{ vehicle: veiculo, dateFrom: intv.de, dateTo: intv.ate }}
          onDelete={podeExcluir ? onExcluir : undefined}
        />
      </div>
    </div>
  )
}

// ─── Gás ─────────────────────────────────────────────────────────────────────

function HistoricoGas({ registros, podeConferir, podeExcluir, onStatus, onExcluir }: {
  registros: GlpRecord[]
  podeConferir: boolean
  podeExcluir: boolean
  onStatus: (id: string, d: Partial<{ recebido: boolean; movimentado: boolean }>) => void
  onExcluir: (id: string) => void
}) {
  const [periodo, setPeriodo] = useState<Periodo>("30")
  const [de, setDe] = useState("")
  const [ate, setAte] = useState("")
  const [fornecedor, setFornecedor] = useState("")
  const [obra, setObra] = useState("")
  const [pessoa, setPessoa] = useState("")
  const [status, setStatus] = useState("")
  const [busca, setBusca] = useState("")

  const nomes = useMemo(() => mapaNomes(registros.map((r) => r.solicitante)), [registros])
  const nomeDe = (r: GlpRecord) => nomes.get(chavePessoa(r.solicitante)) ?? r.solicitante
  const intv = intervalo(periodo, de, ate)

  const filtrados = registros.filter((r) =>
    dentro(r.data, intv) &&
    (!fornecedor || r.fornecedor === fornecedor) &&
    (!obra || r.obra === obra) &&
    (!pessoa || chavePessoa(r.solicitante) === pessoa) &&
    (!status || (status === "pendente" ? !r.recebido : r.recebido)) &&
    (!busca || `${r.solicitante} ${r.obra} ${r.etapaServico} ${r.observacao}`.toLowerCase().includes(busca.toLowerCase())),
  )

  const botijoes = filtrados.reduce((a, r) => a + r.quantidade, 0)
  const pendentes = filtrados.filter((r) => !r.recebido)
  const qtd = (r: GlpRecord) => r.quantidade
  const pessoaOps = [...nomes.entries()].map(([k, v]) => ({ value: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
  const chavePorNome = (nome: string) => [...nomes.entries()].find(([, v]) => v === nome)?.[0] ?? ""
  const label = [rotuloPeriodo(periodo, intv), fornecedor, obra, pessoa ? nomes.get(pessoa) : "", status === "pendente" ? "Pendentes" : status ? "Recebidos" : ""].filter(Boolean).join(" · ")
  const algumFiltro = fornecedor || obra || pessoa || status || busca

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <FiltroPeriodo periodo={periodo} setPeriodo={setPeriodo} de={de} setDe={setDe} ate={ate} setAte={setAte} />
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Seletor label="Fornecedor" value={fornecedor} onChange={setFornecedor} todos="Todos" opcoes={opcoes(registros.map((r) => r.fornecedor)).map((v) => ({ value: v, label: v }))} />
          <Seletor label="Obra" value={obra} onChange={setObra} todos="Todas" opcoes={opcoes(registros.map((r) => r.obra)).map((v) => ({ value: v, label: v }))} />
          <Seletor label="Solicitante" value={pessoa} onChange={setPessoa} todos="Todos" opcoes={pessoaOps} />
          <Seletor label="Recebimento" value={status} onChange={setStatus} todos="Todos" opcoes={[{ value: "pendente", label: "Pendente" }, { value: "recebido", label: "Recebido" }]} />
          <label className="block col-span-2 lg:col-span-1">
            <span className="block text-xs font-semibold text-slate-500 mb-1">Buscar</span>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Etapa, observação..." className={`${inputCls} py-2.5 text-sm`} />
          </label>
        </div>
        {algumFiltro && (
          <div className="flex flex-wrap items-center gap-2">
            {fornecedor && <Chip texto={fornecedor} onLimpar={() => setFornecedor("")} />}
            {obra && <Chip texto={obra} onLimpar={() => setObra("")} />}
            {pessoa && <Chip texto={nomes.get(pessoa) ?? pessoa} onLimpar={() => setPessoa("")} />}
            {status && <Chip texto={status === "pendente" ? "Pendentes" : "Recebidos"} onLimpar={() => setStatus("")} />}
            {busca && <Chip texto={`"${busca}"`} onLimpar={() => setBusca("")} />}
            <button type="button" onClick={() => { setFornecedor(""); setObra(""); setPessoa(""); setStatus(""); setBusca("") }} className="text-xs font-semibold text-slate-400 hover:text-slate-700">
              Limpar tudo
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Indicador valor={num(filtrados.length)} rotulo="Solicitações" detalhe={rotuloPeriodo(periodo, intv)} />
        <Indicador valor={num(botijoes)} rotulo="Botijões" />
        <Indicador valor={num(new Set(filtrados.map((r) => r.obra)).size)} rotulo="Obras atendidas" />
        <Indicador valor={num(pendentes.length)} rotulo="Sem confirmação de recebimento" detalhe={`${pendentes.reduce((a, r) => a + r.quantidade, 0)} botijões`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Botijões por mês" subtitulo="Últimos 12 meses do filtro" className="lg:col-span-2">
          <Colunas dados={porMes(filtrados, (r) => r.data, qtd).map((p) => ({ ...p, detalhe: "botijões" }))} />
        </Cartao>
        <Cartao titulo="Botijões por fornecedor" subtitulo="Clique para filtrar">
          <BarrasHorizontais dados={agrupar(filtrados, (r) => r.fornecedor, qtd)} onSelect={(v) => setFornecedor(fornecedor === v ? "" : v)} selecionado={fornecedor} />
        </Cartao>
        <Cartao titulo="Botijões por obra" subtitulo="Clique para filtrar">
          <BarrasHorizontais dados={agrupar(filtrados, (r) => r.obra, qtd)} limite={8} onSelect={(v) => setObra(obra === v ? "" : v)} selecionado={obra} />
        </Cartao>
        <Cartao titulo="Botijões por solicitante" subtitulo="Clique para filtrar">
          <BarrasHorizontais
            dados={agrupar(filtrados, nomeDe, qtd)}
            limite={8}
            onSelect={(n) => { const k = chavePorNome(n); setPessoa(pessoa === k ? "" : k) }}
            selecionado={pessoa ? nomes.get(pessoa) : undefined}
          />
        </Cartao>
        <Cartao titulo="Recebimento" subtitulo="Solicitações marcadas como recebidas">
          <BarraDividida
            a={{ label: "Recebido", value: filtrados.length - pendentes.length }}
            b={{ label: "Pendente", value: pendentes.length }}
          />
          <div className="mt-6">
            <div className="text-xs font-semibold text-slate-500 mb-2">Pendentes, por obra</div>
            <BarrasHorizontais dados={agrupar(pendentes, (r) => r.obra)} limite={5} />
          </div>
        </Cartao>
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-800 mb-3">Registros</h3>
        <GlpHistorico
          key={label}
          embedded
          records={filtrados}
          externalLabel={label}
          onStatusChange={podeConferir ? onStatus : undefined}
          onDelete={podeExcluir ? onExcluir : undefined}
        />
      </div>
    </div>
  )
}

// ─── Checklist ───────────────────────────────────────────────────────────────

function HistoricoChecklist({ registros, podeExcluir, onExcluir }: {
  registros: Checklist[]
  podeExcluir: boolean
  onExcluir: (id: string) => void
}) {
  const [periodo, setPeriodo] = useState<Periodo>("30")
  const [de, setDe] = useState("")
  const [ate, setAte] = useState("")
  const [veiculo, setVeiculo] = useState("")
  const [pessoa, setPessoa] = useState("")
  const [situacao, setSituacao] = useState("")

  const nomes = useMemo(() => mapaNomes(registros.map((r) => r.conferente)), [registros])
  const nomeDe = (r: Checklist) => nomes.get(chavePessoa(r.conferente)) ?? r.conferente
  const intv = intervalo(periodo, de, ate)

  const filtrados = registros.filter((r) =>
    dentro(r.data, intv) &&
    (!veiculo || r.vehicle === veiculo) &&
    (!pessoa || chavePessoa(r.conferente) === pessoa) &&
    (!situacao || (situacao === "problema" ? problemas(r).length > 0 : problemas(r).length === 0)),
  )

  const comProblema = filtrados.filter((r) => problemas(r).length > 0)
  const dias = new Set(filtrados.map((r) => dataLocal(r.data))).size
  // Km rodados = maior leitura − menor leitura de cada veículo no período.
  const kmPorVeiculo = agrupar(filtrados, (r) => r.vehicle).map((p) => {
    const kms = filtrados.filter((r) => r.vehicle === p.label).map((r) => r.km)
    return { label: p.label, value: kms.length > 1 ? Math.max(...kms) - Math.min(...kms) : 0 }
  }).sort((a, b) => b.value - a.value)
  const kmTotal = kmPorVeiculo.reduce((a, p) => a + p.value, 0)
  const porItem = agrupar(filtrados.flatMap((r) => problemas(r)), (x) => x)

  const pessoaOps = [...nomes.entries()].map(([k, v]) => ({ value: k, label: v })).sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
  const chavePorNome = (nome: string) => [...nomes.entries()].find(([, v]) => v === nome)?.[0] ?? ""
  const label = [rotuloPeriodo(periodo, intv), veiculo, pessoa ? nomes.get(pessoa) : "", situacao === "problema" ? "Com problema" : situacao ? "Sem problema" : ""].filter(Boolean).join(" · ")
  const algumFiltro = veiculo || pessoa || situacao

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <FiltroPeriodo periodo={periodo} setPeriodo={setPeriodo} de={de} setDe={setDe} ate={ate} setAte={setAte} />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Seletor label="Veículo" value={veiculo} onChange={setVeiculo} todos="Todos" opcoes={opcoes(registros.map((r) => r.vehicle)).map((v) => ({ value: v, label: v }))} />
          <Seletor label="Conferente" value={pessoa} onChange={setPessoa} todos="Todos" opcoes={pessoaOps} />
          <Seletor label="Situação" value={situacao} onChange={setSituacao} todos="Todas" opcoes={[{ value: "problema", label: "Com problema" }, { value: "ok", label: "Sem problema" }]} />
        </div>
        {algumFiltro && (
          <div className="flex flex-wrap items-center gap-2">
            {veiculo && <Chip texto={veiculo} onLimpar={() => setVeiculo("")} />}
            {pessoa && <Chip texto={nomes.get(pessoa) ?? pessoa} onLimpar={() => setPessoa("")} />}
            {situacao && <Chip texto={situacao === "problema" ? "Com problema" : "Sem problema"} onLimpar={() => setSituacao("")} />}
            <button type="button" onClick={() => { setVeiculo(""); setPessoa(""); setSituacao("") }} className="text-xs font-semibold text-slate-400 hover:text-slate-700">Limpar tudo</button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Indicador valor={num(filtrados.length)} rotulo="Checklists" detalhe={rotuloPeriodo(periodo, intv)} />
        <Indicador valor={num(dias)} rotulo="Dias com checklist" />
        <Indicador valor={filtrados.length ? `${Math.round((comProblema.length / filtrados.length) * 100)}%` : "—"} rotulo="Com algum problema" detalhe={`${comProblema.length} de ${filtrados.length}`} />
        <Indicador valor={`${num(kmTotal)} km`} rotulo="Rodados no período" detalhe="pelas leituras do painel" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Checklists por mês" subtitulo="Últimos 12 meses do filtro" className="lg:col-span-2">
          <Colunas dados={porMes(filtrados, (r) => r.data).map((p) => ({ ...p, detalhe: "checklists" }))} />
        </Cartao>
        <Cartao titulo="Problemas encontrados" subtitulo="Quantas vezes cada item apareceu com problema">
          <BarrasHorizontais dados={porItem} />
        </Cartao>
        <Cartao titulo="Km rodados por veículo" subtitulo="Diferença entre a maior e a menor leitura no período">
          <BarrasHorizontais dados={kmPorVeiculo} unidade=" km" />
        </Cartao>
        <Cartao titulo="Checklists por veículo" subtitulo="Clique para filtrar">
          <BarrasHorizontais dados={agrupar(filtrados, (r) => r.vehicle)} onSelect={(v) => setVeiculo(veiculo === v ? "" : v)} selecionado={veiculo} />
        </Cartao>
        <Cartao titulo="Limpeza">
          <div className="text-xs font-semibold text-slate-500 mb-2">Externa</div>
          <BarraDividida
            a={{ label: "Limpo", value: filtrados.filter((r) => r.externoLimpeza === "Limpo").length }}
            b={{ label: "Sujo", value: filtrados.filter((r) => r.externoLimpeza === "Sujo").length }}
          />
          <div className="text-xs font-semibold text-slate-500 mb-2 mt-6">Interna</div>
          <BarraDividida
            a={{ label: "Limpo", value: filtrados.filter((r) => r.internoLimpeza === "Limpo").length }}
            b={{ label: "Sujo", value: filtrados.filter((r) => r.internoLimpeza === "Sujo").length }}
          />
        </Cartao>
        <Cartao titulo="Checklists por conferente" subtitulo="Clique para filtrar" className="lg:col-span-2">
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
        <ChecklistLista key={label} lista={filtrados} rotulo={label} onDelete={podeExcluir ? onExcluir : undefined} />
      </div>
    </div>
  )
}

// ─── Página ──────────────────────────────────────────────────────────────────

export default function HistoricoPage({ tipoInicial = "frota" }: { tipoInicial?: TipoHistorico }) {
  const { perfil } = useAuth()
  const pode = permissoes(perfil?.nivel)
  const [tipo, setTipo] = useState<TipoHistorico>(tipoInicial)
  const [frota, setFrota] = useState<FleetRecord[] | null>(null)
  const [gas, setGas] = useState<GlpRecord[] | null>(null)
  const [checklists, setChecklists] = useState<Checklist[] | null>(null)
  const [inspecoes, setInspecoes] = useState<Inspecao[] | null>(null)
  const [subCk, setSubCk] = useState<"diario" | "semanal" | "anterior">("diario")
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => { setTipo(tipoInicial) }, [tipoInicial])

  useEffect(() => {
    if (tipo === "frota" && frota === null) {
      fetchFrotaRecords().then(setFrota).catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar a frota")))
    }
    if (tipo === "gas" && gas === null) {
      fetchGlpRecords().then(setGas).catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar o gás")))
    }
    if (tipo === "checklist" && subCk === "anterior" && checklists === null) {
      fetchChecklists().then(setChecklists).catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar os checklists")))
    }
    if (tipo === "checklist" && subCk !== "anterior" && inspecoes === null) {
      fetchInspecoes().then(setInspecoes).catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar os checklists")))
    }
  }, [tipo, frota, gas, checklists, inspecoes, subCk])

  async function excluirInspecao(id: string) {
    try {
      await deleteInspecao(id)
      setInspecoes((p) => p?.filter((r) => r.id !== id) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao excluir")) }
  }
  async function decidir(id: string, d: "aprovado" | "devolvido", comentario: string) {
    if (!perfil) return
    try {
      const up = await decidirSemanal(id, d, { id: perfil.id, nome: perfil.nome }, comentario)
      setInspecoes((p) => p?.map((r) => (r.id === id ? up : r)) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao salvar a aprovação")) }
  }

  async function excluirChecklist(id: string) {
    try {
      await deleteChecklist(id)
      setChecklists((p) => p?.filter((r) => r.id !== id) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao excluir")) }
  }

  async function excluirFrota(id: string) {
    try {
      await deleteFrotaRecord(id)
      setFrota((p) => p?.filter((r) => r.id !== id) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao excluir")) }
  }
  async function statusGas(id: string, d: Partial<{ recebido: boolean; movimentado: boolean }>) {
    try {
      const up = await updateGlpStatus(id, d)
      setGas((p) => p?.map((r) => (r.id === id ? up : r)) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao atualizar")) }
  }
  async function excluirGas(id: string) {
    try {
      await deleteGlpSolicitacao(id)
      setGas((p) => p?.filter((r) => r.id !== id) ?? p)
    } catch (e) { setErro(mensagemErroFrota(e, "Erro ao excluir")) }
  }

  const dados = tipo === "frota" ? frota : tipo === "gas" ? gas : subCk === "anterior" ? checklists : inspecoes

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader titulo="Histórico" subtitulo="RELATÓRIOS E GRÁFICOS" largura="max-w-6xl">
        {/* Alternador Frota | Gás */}
        <div className="inline-flex bg-slate-100 rounded-xl p-1" role="tablist">
          {([["frota", "Frota"], ["gas", "Gás"], ["checklist", "Checklist"]] as const).map(([id, txt]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tipo === id}
              onClick={() => setTipo(id)}
              className={`px-3 md:px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${tipo === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {txt}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 pb-28 md:pb-10">
        {erro && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
            <span>{erro}</span>
            <button onClick={() => setErro(null)} className="text-red-400 font-bold ml-3">✕</button>
          </div>
        )}
        {dados === null ? (
          <div className="py-16 text-center text-slate-400 text-sm">Carregando registros...</div>
        ) : tipo === "frota" ? (
          <HistoricoFrota registros={frota!} podeExcluir={pode.excluirRegistros} onExcluir={excluirFrota} />
        ) : tipo === "checklist" ? (
          <>
            <div className="flex flex-wrap gap-1.5 mb-4" role="tablist" aria-label="Tipo de checklist">
              {([["diario", "Diário"], ["semanal", "Semanal"], ["anterior", "Modelo anterior"]] as const).map(([id, txt]) => (
                <button key={id} role="tab" aria-selected={subCk === id} onClick={() => setSubCk(id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${subCk === id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"}`}>
                  {txt}
                </button>
              ))}
            </div>
            {subCk === "anterior" ? (
              <HistoricoChecklist registros={checklists!} podeExcluir={pode.excluirRegistros} onExcluir={excluirChecklist} />
            ) : (
              <HistoricoInspecoes
                key={subCk}
                tipo={subCk}
                registros={inspecoes!.filter((r) => r.tipo === subCk)}
                podeExcluir={pode.excluirRegistros}
                onExcluir={excluirInspecao}
                onDecidir={pode.excluirRegistros ? decidir : undefined}
              />
            )}
          </>
        ) : (
          <HistoricoGas
            registros={gas!}
            podeConferir={pode.conferirGlp}
            podeExcluir={pode.excluirRegistros}
            onStatus={statusGas}
            onExcluir={excluirGas}
          />
        )}
      </div>
    </div>
  )
}
