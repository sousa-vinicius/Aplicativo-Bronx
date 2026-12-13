import { useEffect, useState } from "react"
import type { Checklist as ChecklistAntigo, FleetRecord, Inspecao } from "./types"
import { FLEET, placaDe } from "./constants"
import { useAuth, permissoes } from "./lib/auth"
import { fetchInspecoes, insertInspecao, decidirSemanal, segundaDaSemana, rotuloSemana } from "./lib/inspecaoApi"
import { fetchChecklists } from "./lib/checklistApi"
import { fetchFrotaRecords, mensagemErroFrota } from "./lib/frotaApi"
import { rotuloSituacao } from "./lib/inspecaoExport"
import type { TipoInspecao } from "./lib/inspecaoCatalogo"
import { InspecaoForm } from "./components/InspecaoForm"
import { InspecaoLista, SeloStatus } from "./components/InspecaoLista"
import { PageHeader } from "./components/Shell"
import { dataLocal } from "./lib/relatorio"

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })

function Progresso({ feitos, total, legenda, data }: { feitos: number; total: number; legenda: string; data: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-3xl font-bold text-slate-900 leading-none" style={{ fontFamily: "var(--font-display)" }}>
            {feitos}<span className="text-slate-300"> / {total}</span>
          </div>
          <div className="text-xs font-semibold text-slate-500 mt-2">{legenda}</div>
        </div>
        <div className="text-xs text-slate-400 text-right">{data}</div>
      </div>
      <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(feitos / total) * 100}%` }} />
      </div>
    </div>
  )
}

export default function Checklist({ onAbrirHistorico }: { onAbrirHistorico?: () => void }) {
  const { perfil } = useAuth()
  const pode = permissoes(perfil?.nivel)
  const [aba, setAba] = useState<TipoInspecao>("diario")
  const [lista, setLista] = useState<Inspecao[]>([])
  const [antigos, setAntigos] = useState<ChecklistAntigo[]>([])
  const [frota, setFrota] = useState<FleetRecord[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [form, setForm] = useState<{ tipo: TipoInspecao; veiculo: string } | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([
      fetchInspecoes(),
      fetchChecklists().catch(() => [] as ChecklistAntigo[]),
      fetchFrotaRecords().catch(() => [] as FleetRecord[]),
    ])
      .then(([i, a, f]) => { setLista(i); setAntigos(a); setFrota(f) })
      .catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar os checklists")))
      .finally(() => setCarregando(false))
  }, [])

  const hoje = dataLocal(new Date().toISOString())
  const semana = segundaDaSemana()
  const diarioHoje = (v: string) => lista.find((i) => i.tipo === "diario" && i.vehicle === v && dataLocal(i.data) === hoje)
  // Na semana: vale o mais recente; se foi devolvido, o veículo volta a ficar pendente.
  const semanalDaSemana = (v: string) => lista.find((i) => i.tipo === "semanal" && i.vehicle === v && i.semanaInicio === semana)
  const emCampo = (v: string) => frota.find((r) => r.vehicle === v && r.status === "ativo")
  const aguardando = lista.filter((i) => i.tipo === "semanal" && i.aprovacao === "pendente")

  // Último KM conhecido: inspeções novas ou checklists antigos, o que for mais recente.
  function ultimoKm(v: string) {
    const a = lista.find((i) => i.vehicle === v)
    const b = antigos.find((c) => c.vehicle === v)
    const cands = [a && { km: a.km, data: a.data }, b && { km: b.km, data: b.data }].filter(Boolean) as { km: number; data: string }[]
    return cands.sort((x, y) => y.data.localeCompare(x.data))[0]
  }

  async function salvar(i: Omit<Inspecao, "id" | "totalNc" | "ncSeguranca">) {
    if (saving) return
    setSaving(true)
    try {
      const novo = await insertInspecao(i)
      setLista((p) => [novo, ...p])
      setAviso(novo.tipo === "diario"
        ? `Checklist diário do ${novo.vehicle} salvo${novo.totalNc ? ` com ${novo.totalNc} não conformidade(s)` : ", sem não conformidades"}.${novo.liberacao === "nao" ? " Veículo marcado como NÃO liberado." : ""}`
        : `Checklist semanal do ${novo.vehicle} enviado para aprovação do administrador.`)
      setForm(null)
      window.scrollTo(0, 0)
    } catch (e) {
      setErro(mensagemErroFrota(e, "Erro ao salvar o checklist"))
    } finally {
      setSaving(false)
    }
  }

  async function decidir(id: string, d: "aprovado" | "devolvido", comentario: string) {
    if (!perfil) return
    try {
      const up = await decidirSemanal(id, d, { id: perfil.id, nome: perfil.nome }, comentario)
      setLista((p) => p.map((x) => (x.id === id ? up : x)))
      setAviso(d === "aprovado" ? `Checklist semanal do ${up.vehicle} aprovado.` : `Checklist semanal do ${up.vehicle} devolvido ao conferente.`)
    } catch (e) {
      setErro(mensagemErroFrota(e, "Erro ao salvar a aprovação"))
    }
  }

  function abrir(tipo: TipoInspecao, v: string) {
    const feito = tipo === "diario" ? diarioHoje(v) : semanalDaSemana(v)
    if (feito && !(tipo === "semanal" && feito.aprovacao === "devolvido")) {
      const msg = tipo === "diario"
        ? `O ${v} já tem checklist diário hoje (${hora(feito.data)}, ${feito.responsavel}). Fazer outro?`
        : `O ${v} já tem checklist semanal nesta semana (${dia(feito.data)}, ${feito.responsavel}). Fazer outro?`
      if (!window.confirm(msg)) return
    }
    setAviso(null)
    setErro(null)
    setForm({ tipo, veiculo: v })
  }

  const feitosHoje = FLEET.filter((v) => diarioHoje(v)).length
  const feitosSemana = FLEET.filter((v) => { const s = semanalDaSemana(v); return s && s.aprovacao !== "devolvido" }).length

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        titulo="Checklist"
        subtitulo="CONTROLE DE FROTA · DIÁRIO E SEMANAL"
        largura={form ? "max-w-2xl" : "max-w-3xl"}
        trilha={form ? <span className="text-slate-300 text-sm">/ <span className="text-slate-500 text-sm">{form.tipo === "diario" ? "Diário" : "Semanal"}</span></span> : undefined}
      >
        {!form && (
          <div className="inline-flex bg-slate-100 rounded-xl p-1" role="tablist">
            {([["diario", "Diário"], ["semanal", "Semanal"]] as const).map(([id, txt]) => (
              <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}
                className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors ${aba === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
                {txt}
                {id === "semanal" && pode.excluirRegistros && aguardando.length > 0 && (
                  <span className="ml-1.5 text-[10px] bg-blue-600 text-white rounded-full px-1.5 py-0.5">{aguardando.length}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </PageHeader>

      {erro && (
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
            <span>{erro}</span>
            <button onClick={() => setErro(null)} className="text-red-400 font-bold ml-3">✕</button>
          </div>
        </div>
      )}

      {form && perfil ? (
        <InspecaoForm
          key={form.tipo + form.veiculo}
          tipo={form.tipo}
          veiculo={form.veiculo}
          perfil={perfil}
          ultimoKm={ultimoKm(form.veiculo)}
          semanaInicio={semana}
          saving={saving}
          onSubmit={salvar}
          onBack={() => setForm(null)}
        />
      ) : (
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 pb-28 md:pb-10">
          {aviso && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
              <span>{aviso}</span>
              <button onClick={() => setAviso(null)} className="text-emerald-500 font-bold ml-3">✕</button>
            </div>
          )}

          {aba === "diario" ? (
            <Progresso feitos={feitosHoje} total={FLEET.length} legenda="veículos inspecionados hoje"
              data={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })} />
          ) : (
            <Progresso feitos={feitosSemana} total={FLEET.length} legenda="checklists semanais enviados" data={`Semana ${rotuloSemana(semana)}`} />
          )}

          {aba === "semanal" && pode.excluirRegistros && aguardando.length > 0 && (
            <div className="mb-6">
              <div className="text-xs font-bold tracking-widest text-blue-600 uppercase mb-3" style={{ fontFamily: "var(--font-mono)" }}>
                Aguardando sua aprovação ({aguardando.length})
              </div>
              <InspecaoLista lista={aguardando} tipo="semanal" rotulo="aguardando aprovacao" onDecidir={decidir} />
            </div>
          )}

          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-bold tracking-widest text-slate-400 uppercase" style={{ fontFamily: "var(--font-mono)" }}>
              Toque no veículo para {aba === "diario" ? "inspecionar" : "fazer o semanal"}
            </div>
            {onAbrirHistorico && (
              <button onClick={onAbrirHistorico} className="text-xs text-slate-400 hover:text-slate-700 font-medium">Ver histórico →</button>
            )}
          </div>

          {carregando ? (
            <div className="py-10 text-center text-slate-400 text-sm">Carregando...</div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {FLEET.map((v) => {
                const feito = aba === "diario" ? diarioHoje(v) : semanalDaSemana(v)
                const fora = emCampo(v)
                const placa = placaDe(v)
                const ult = ultimoKm(v)
                const borda = !feito ? "border-slate-200 hover:border-slate-300"
                  : aba === "diario"
                    ? (feito.liberacao === "nao" ? "border-red-300" : feito.liberacao === "restricao" || feito.totalNc ? "border-amber-200" : "border-emerald-200")
                    : (feito.aprovacao === "devolvido" ? "border-red-300" : feito.aprovacao === "aprovado" ? "border-emerald-200" : "border-blue-200")
                return (
                  <button key={v} type="button" onClick={() => abrir(aba, v)}
                    className={`text-left bg-white rounded-2xl border-2 p-4 active:scale-[0.98] transition-all hover:shadow-sm ${borda}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-slate-800 text-sm">
                        {v}{placa && <span className="text-slate-400 font-normal"> · {placa}</span>}
                      </div>
                      {feito ? <SeloStatus i={feito} /> : <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 flex-shrink-0">Pendente</span>}
                    </div>

                    {feito ? (
                      <div className="mt-2 text-xs text-slate-500">
                        {aba === "diario" ? `Às ${hora(feito.data)}` : `Em ${dia(feito.data)}`} por {feito.responsavel} · {feito.km.toLocaleString("pt-BR")} km
                        <div className={`mt-1 font-medium ${feito.totalNc ? "text-red-600" : "text-emerald-600"}`}>
                          {feito.totalNc ? `${feito.totalNc} NC${feito.ncSeguranca ? ` · ${feito.ncSeguranca} de segurança` : ""}` : "Sem não conformidades"}
                          {aba === "semanal" && <span className="text-slate-500 font-normal"> · {rotuloSituacao(feito.situacao)}</span>}
                        </div>
                        {aba === "semanal" && feito.aprovacao === "devolvido" && (
                          <div className="mt-1 text-red-600 font-semibold">Devolvido{feito.comentarioAprovacao ? `: ${feito.comentarioAprovacao}` : ""} — toque para refazer</div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 text-xs text-slate-400">
                        {ult ? `Último registro: ${dia(ult.data)} · ${ult.km.toLocaleString("pt-BR")} km` : "Nenhum checklist ainda"}
                      </div>
                    )}

                    {fora && <div className="mt-2 text-xs font-semibold text-amber-600">Em campo com {fora.driver}</div>}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {saving && (
        <div className="app-fixed-bottom fixed left-1/2 -translate-x-1/2 bg-slate-900 text-white text-sm px-5 py-2.5 rounded-full shadow-lg z-40">Salvando...</div>
      )}
    </div>
  )
}
