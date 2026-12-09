import { useEffect, useState } from "react"
import type { Checklist as ChecklistT, FleetRecord } from "./types"
import { FLEET } from "./constants"
import { useAuth } from "./lib/auth"
import { fetchChecklists, insertChecklist, problemas } from "./lib/checklistApi"
import { fetchFrotaRecords, mensagemErroFrota } from "./lib/frotaApi"
import { ChecklistForm } from "./components/ChecklistForm"
import { PageHeader } from "./components/Shell"
import { dataLocal } from "./lib/relatorio"

function hora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
}
function dia(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
}

export default function Checklist({ onAbrirHistorico }: { onAbrirHistorico?: () => void }) {
  const { perfil } = useAuth()
  const [lista, setLista] = useState<ChecklistT[]>([])
  const [frota, setFrota] = useState<FleetRecord[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [veiculo, setVeiculo] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([fetchChecklists(), fetchFrotaRecords().catch(() => [] as FleetRecord[])])
      .then(([c, f]) => { setLista(c); setFrota(f) })
      .catch((e) => setErro(mensagemErroFrota(e, "Erro ao carregar os checklists")))
      .finally(() => setCarregando(false))
  }, [])

  const hoje = dataLocal(new Date().toISOString())
  const ultimoDe = (v: string) => lista.find((c) => c.vehicle === v)
  const deHoje = (v: string) => lista.find((c) => c.vehicle === v && dataLocal(c.data) === hoje)
  const feitosHoje = FLEET.filter((v) => deHoje(v)).length
  const emCampo = (v: string) => frota.find((r) => r.vehicle === v && r.status === "ativo")

  async function salvar(c: Omit<ChecklistT, "id">) {
    if (saving) return
    setSaving(true)
    try {
      const novo = await insertChecklist(c)
      setLista((p) => [novo, ...p])
      const probs = problemas(novo)
      setAviso(probs.length
        ? `Checklist do ${novo.vehicle} salvo. Atenção: ${probs.join(", ")}.`
        : `Checklist do ${novo.vehicle} salvo. Tudo certo.`)
      setVeiculo(null)
      window.scrollTo(0, 0)
    } catch (e) {
      setErro(mensagemErroFrota(e, "Erro ao salvar o checklist"))
    } finally {
      setSaving(false)
    }
  }

  function abrir(v: string) {
    const feito = deHoje(v)
    if (feito && !window.confirm(`O ${v} já foi verificado hoje às ${hora(feito.data)} por ${feito.conferente}. Fazer outro checklist?`)) return
    setAviso(null)
    setErro(null)
    setVeiculo(v)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        titulo="Checklist"
        subtitulo="VERIFICAÇÃO DIÁRIA DOS VEÍCULOS"
        largura={veiculo ? "max-w-lg" : "max-w-3xl"}
        trilha={veiculo ? <span className="text-slate-300 text-sm">/ <span className="text-slate-500 text-sm">Novo</span></span> : undefined}
      />

      {erro && (
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
            <span>{erro}</span>
            <button onClick={() => setErro(null)} className="text-red-400 font-bold ml-3">✕</button>
          </div>
        </div>
      )}

      {veiculo && perfil ? (
        <ChecklistForm
          veiculo={veiculo}
          perfil={perfil}
          ultimo={ultimoDe(veiculo)}
          saving={saving}
          onSubmit={salvar}
          onBack={() => setVeiculo(null)}
        />
      ) : (
        <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 pb-28 md:pb-10">
          {aviso && (
            <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
              <span>{aviso}</span>
              <button onClick={() => setAviso(null)} className="text-emerald-500 font-bold ml-3">✕</button>
            </div>
          )}

          {/* Progresso do dia */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-3xl font-bold text-slate-900 leading-none" style={{ fontFamily: "var(--font-display)" }}>
                  {feitosHoje}<span className="text-slate-300"> / {FLEET.length}</span>
                </div>
                <div className="text-xs font-semibold text-slate-500 mt-2">veículos verificados hoje</div>
              </div>
              <div className="text-xs text-slate-400 text-right">
                {new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}
              </div>
            </div>
            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(feitosHoje / FLEET.length) * 100}%` }} />
            </div>
          </div>

          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-bold tracking-widest text-slate-400 uppercase" style={{ fontFamily: "var(--font-mono)" }}>
              Toque no veículo para verificar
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
                const feito = deHoje(v)
                const ultimo = ultimoDe(v)
                const probs = feito ? problemas(feito) : []
                const fora = emCampo(v)
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => abrir(v)}
                    className={`text-left bg-white rounded-2xl border-2 p-4 active:scale-[0.98] transition-all hover:shadow-sm ${
                      feito ? (probs.length ? "border-red-200" : "border-emerald-200") : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-slate-800 text-sm">{v}</div>
                      {feito ? (
                        probs.length ? (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex-shrink-0">⚠ {probs.length} problema{probs.length > 1 ? "s" : ""}</span>
                        ) : (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex-shrink-0">✓ OK</span>
                        )
                      ) : (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 flex-shrink-0">Pendente</span>
                      )}
                    </div>

                    {feito ? (
                      <div className="mt-2 text-xs text-slate-500">
                        Verificado às {hora(feito.data)} por {feito.conferente} · {feito.km.toLocaleString("pt-BR")} km
                        {probs.length > 0 && <div className="mt-1 text-red-600 font-medium">{probs.join(" · ")}</div>}
                      </div>
                    ) : (
                      <div className="mt-2 text-xs text-slate-400">
                        {ultimo ? `Último: ${dia(ultimo.data)} · ${ultimo.km.toLocaleString("pt-BR")} km` : "Nenhum checklist ainda"}
                      </div>
                    )}

                    {fora && (
                      <div className="mt-2 text-xs font-semibold text-amber-600">Em campo com {fora.driver}</div>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {saving && (
        <div className="app-fixed-bottom fixed left-1/2 -translate-x-1/2 bg-slate-900 text-white text-sm px-5 py-2.5 rounded-full shadow-lg z-40">
          Salvando...
        </div>
      )}
    </div>
  )
}
