import { useState, useEffect } from "react"
import type { Inspecao } from "./types"
import { fetchDiariosDesde } from "./lib/inspecaoApi"
import type { FleetRecord, FrotasView } from "./types"
import { fetchFrotaRecords, insertFrotaSaida, updateFrotaDevolucao, mensagemErroFrota } from "./lib/frotaApi"
import { useAuth, permissoes } from "./lib/auth"
import { FrotasHome } from "./components/FrotasHome"
import { SaidaForm } from "./components/SaidaForm"
import { DevolucaoSelect } from "./components/DevolucaoSelect"
import { DevolucaoForm } from "./components/DevolucaoForm"
import { PageHeader } from "./components/Shell"

export default function Frotas({ onAbrirHistorico }: { onAbrirHistorico?: () => void }) {
  const [records, setRecords]   = useState<FleetRecord[]>([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [saving, setSaving]     = useState(false)
  const [view, setView]         = useState<FrotasView>("home")
  const [returnId, setReturnId] = useState<string | null>(null)
  const [diarios, setDiarios]   = useState<Inspecao[]>([])
  const { perfil, sair } = useAuth()
  const pode = permissoes(perfil?.nivel)

  async function recarregar() {
    try {
      setRecords(await fetchFrotaRecords())
      setError(null)
    } catch (err: any) {
      setError(mensagemErroFrota(err, "Erro ao carregar dados"))
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    fetchFrotaRecords()
      .then((data) => { if (active) { setRecords(data); setError(null) } })
      .catch((err) => { if (active) setError(mensagemErroFrota(err, "Erro ao carregar dados")) })
      .finally(() => { if (active) setLoading(false) })
    // Checklists diários de hoje, para avisar quando um veículo não foi liberado.
    const inicioDoDia = new Date(); inicioDoDia.setHours(0, 0, 0, 0)
    fetchDiariosDesde(inicioDoDia.toISOString()).then((d) => { if (active) setDiarios(d) }).catch(() => {})
    return () => { active = false }
  }, [])

  // Último checklist diário de hoje de cada veículo.
  const diarioDe = (v: string) => diarios.find((d) => d.vehicle === v)

  const activeVehicles = records.filter((r) => r.status === "ativo").map((r) => r.vehicle)

  async function handleSaida(data: Omit<FleetRecord, "id" | "status">) {
    if (saving) return
    setSaving(true)
    try {
      const created = await insertFrotaSaida(data)
      setRecords((prev) => [created, ...prev])
      setView("home")
    } catch (err: any) {
      setError(mensagemErroFrota(err, "Erro ao salvar saída"))
      // Se outra pessoa tirou o veículo ao mesmo tempo, atualiza a lista.
      if (err?.code === "23505") { await recarregar(); setView("home") }
    } finally {
      setSaving(false)
    }
  }

  function handleReturnSelect(id: string) {
    setReturnId(id)
    setView("devolucao-form")
  }

  async function handleDevolucao(id: string, data: Partial<FleetRecord>) {
    if (saving) return
    setSaving(true)
    try {
      const updated = await updateFrotaDevolucao(id, data)
      setRecords((prev) => prev.map((r) => (r.id === id ? updated : r)))
      setReturnId(null)
      setView("home")
      // Comum e conferente saem do app depois de devolver o veículo.
      if (pode.sairAposDevolucao) {
        await sair(`Devolução do ${updated.vehicle} registrada. Você saiu do aplicativo.`)
        return
      }
    } catch (err: any) {
      setError(mensagemErroFrota(err, "Erro ao salvar devolução"))
    } finally {
      setSaving(false)
    }
  }

  const returnRecord = returnId ? records.find((r) => r.id === returnId) ?? null : null

  return (
    <div className="min-h-screen bg-slate-50">
      <PageHeader
        titulo="Frotas"
        subtitulo="GESTÃO DE VEÍCULOS"
        largura={view === "home" ? "max-w-5xl" : "max-w-lg"}
        trilha={view !== "home" ? (
          <span className="text-slate-300 text-sm">
            / <span className="text-slate-500 text-sm">
              {view === "saida" && "Nova Saída"}
              {(view === "devolucao-select" || view === "devolucao-form") && "Devolução"}
            </span>
          </span>
        ) : undefined}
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
            <FrotasHome
              records={records}
              onSaida={() => setView("saida")}
              onDevolucao={() => setView("devolucao-select")}
              onHistorico={onAbrirHistorico}
              mostrarDevolvidos={pode.verHistorico}
              diarioDe={diarioDe}
            />
          )}
          {view === "saida" && (
            <SaidaForm
              activeVehicles={activeVehicles}
              diarioDe={diarioDe}
              perfil={perfil!}
              podeEscolherCondutor={pode.saidaPorOutro}
              saving={saving}
              onSubmit={handleSaida}
              onBack={() => setView("home")}
            />
          )}
          {view === "devolucao-select" && (
            <DevolucaoSelect
              records={records}
              onSelect={handleReturnSelect}
              onBack={() => setView("home")}
            />
          )}
          {view === "devolucao-form" && returnRecord && (
            <DevolucaoForm
              record={returnRecord}
              perfil={perfil!}
              saving={saving}
              avisoSaida={pode.sairAposDevolucao}
              onSubmit={handleDevolucao}
              onBack={() => { setReturnId(null); setView("devolucao-select") }}
            />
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
