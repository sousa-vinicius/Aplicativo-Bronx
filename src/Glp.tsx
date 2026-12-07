import { useState, useEffect } from "react"
import type { GlpRecord, GlpView } from "./types"
import { fetchGlpRecords, insertGlpSolicitacao } from "./lib/glpApi"
import { GlpHome } from "./components/GlpHome"
import { GlpForm } from "./components/GlpForm"
import { PageHeader } from "./components/Shell"
import { useAuth, permissoes } from "./lib/auth"
import { mensagemErroFrota as mensagemErro } from "./lib/frotaApi"

export default function Glp({ onAbrirHistorico }: { onAbrirHistorico?: () => void }) {
  const [records, setRecords] = useState<GlpRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [saving, setSaving]   = useState(false)
  const [view, setView]       = useState<GlpView>("home")
  const { perfil } = useAuth()
  const pode = permissoes(perfil?.nivel)

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchGlpRecords()
      .then((data) => { if (active) { setRecords(data); setError(null) } })
      .catch((err) => { if (active) setError(err.message ?? "Erro ao carregar dados") })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function handleNova(data: {
    solicitante: string
    data: string
    fornecedor: string
    quantidade: number
    etapaServico: string
    obra: string
    observacao: string
  }) {
    if (saving || !perfil) return
    setSaving(true)
    try {
      const created = await insertGlpSolicitacao({ ...data, solicitante: perfil.nome, userId: perfil.id })
      setRecords((prev) => [created, ...prev])
      setView("home")
    } catch (err: any) {
      setError(mensagemErro(err, "Erro ao salvar solicitação"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        titulo="Solicitação de GLP"
        subtitulo="GÁS LIQUEFEITO DE PETRÓLEO"
        largura="max-w-lg"
        trilha={view === "nova" ? <span className="text-slate-300 text-sm">/ <span className="text-slate-500 text-sm">Nova</span></span> : undefined}
      />

      {error && (
        <div className="max-w-lg mx-auto px-5 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 font-bold ml-3">✕</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="max-w-lg mx-auto px-5 py-16 text-center text-slate-400 text-sm">Carregando registros...</div>
      ) : (
        <>
          {view === "home" && (
            <GlpHome
              // Usuário comum vê só as próprias solicitações; conferente e admin veem todas.
              records={pode.verHistorico ? records : records.filter((r) => r.userId === perfil?.id)}
              podeVerHistorico={pode.verHistorico}
              onNova={() => setView("nova")}
              onHistorico={onAbrirHistorico}
            />
          )}
          {view === "nova" && (
            <GlpForm solicitante={perfil?.nome ?? ""} saving={saving} onSubmit={handleNova} onBack={() => setView("home")} />
          )}

        </>
      )}

      {saving && (
        <div className="app-fixed-bottom fixed left-1/2 -translate-x-1/2 bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg">
          Salvando...
        </div>
      )}
    </div>
  )
}
