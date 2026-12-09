import { useState } from "react"
import type { Checklist } from "../types"
import { fetchChecklistFotos, problemas } from "../lib/checklistApi"
import { CondBadge, FuelPip, Lightbox } from "./ui"
import { fmt, csvEscape, downloadBlob } from "../utils"
import { exportChecklistPDF } from "../lib/checklistExport"

function Linha({ rotulo, ok, valor, obs }: { rotulo: string; ok: boolean; valor: string; obs?: string }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-xs text-slate-500">{rotulo}</span>
      <span className="text-right">
        <span className={`text-xs font-semibold ${ok ? "text-emerald-700" : "text-red-600"}`}>{ok ? "✓" : "⚠"} {valor}</span>
        {!ok && obs && <span className="block text-xs text-slate-500 mt-0.5">{obs}</span>}
      </span>
    </div>
  )
}

function exportarCSV(lista: Checklist[], rotulo: string) {
  const cab = ["Data", "Veículo", "Conferente", "Pintura", "Obs. pintura", "Pneus", "Obs. pneus", "Limpeza externa", "Avaria externa", "Obs. avaria externa",
    "Km", "Combustível (%)", "Limpeza interna", "Avaria no porta-malas", "Obs. porta-malas", "Avaria interna", "Obs. avaria interna", "Observações", "Problemas"]
  const linhas = lista.map((c) => [
    fmt(c.data), c.vehicle, c.conferente, c.pintura, c.pinturaObs, c.pneus, c.pneusObs, c.externoLimpeza,
    c.avariaExterna ? "Sim" : "Não", c.avariaExternaObs, String(c.km), String(c.combustivel), c.internoLimpeza,
    c.portaMalas === "OK" ? "Não" : "Sim", c.portaMalasObs,
    c.avariaInterna ? "Sim" : "Não", c.avariaInternaObs, c.observacoes, problemas(c).join(", "),
  ].map(csvEscape).join(";"))
  const nome = `checklist-${rotulo.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.csv`
  downloadBlob(nome, "﻿" + [cab.join(";"), ...linhas].join("\n"), "text/csv;charset=utf-8")
}

export function ChecklistLista({ lista, rotulo, onDelete }: {
  lista: Checklist[]
  rotulo: string
  onDelete?: (id: string) => void
}) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [fotos, setFotos] = useState<Record<string, string[] | "carregando">>({})
  const [zoom, setZoom] = useState<string | null>(null)
  const [limite, setLimite] = useState(30)
  const [gerandoPdf, setGerandoPdf] = useState(false)

  async function abrir(c: Checklist) {
    const novo = aberto === c.id ? null : c.id
    setAberto(novo)
    if (novo && !fotos[c.id]) {
      setFotos((p) => ({ ...p, [c.id]: "carregando" }))
      try {
        const f = await fetchChecklistFotos(c.id)
        setFotos((p) => ({ ...p, [c.id]: f }))
      } catch {
        setFotos((p) => ({ ...p, [c.id]: [] }))
      }
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 md:max-w-md">
        <button
          type="button"
          onClick={() => exportarCSV(lista, rotulo)}
          disabled={lista.length === 0}
          className="flex-1 border border-slate-200 bg-white rounded-xl py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          ⤓ Baixar CSV
        </button>
        <button
          type="button"
          onClick={async () => {
            setGerandoPdf(true)
            try { await exportChecklistPDF(lista, rotulo) } finally { setGerandoPdf(false) }
          }}
          disabled={lista.length === 0 || gerandoPdf}
          className="flex-1 rounded-xl py-2.5 text-sm font-semibold border border-emerald-400 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40"
        >
          {gerandoPdf ? "Gerando..." : "⤓ Baixar PDF"}
        </button>
      </div>
      <div className="text-xs text-slate-400 mb-3" style={{ fontFamily: "var(--font-mono)" }}>{lista.length} checklist(s) encontrado(s)</div>

      <div className="grid gap-3 md:grid-cols-2 items-start">
        {lista.slice(0, limite).map((c) => {
          const probs = problemas(c)
          const isOpen = aberto === c.id
          const f = fotos[c.id]
          return (
            <div key={c.id} className={`bg-white rounded-2xl border ${probs.length ? "border-red-200" : "border-slate-200"}`}>
              <button type="button" onClick={() => abrir(c)} className="w-full text-left p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-800 text-sm">{c.vehicle}</div>
                  {probs.length
                    ? <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 flex-shrink-0">⚠ {probs.length}</span>
                    : <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 flex-shrink-0">✓ OK</span>}
                </div>
                <div className="text-xs text-slate-500 mt-1">{fmt(c.data)} · {c.conferente}</div>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">{c.km.toLocaleString("pt-BR")} km</span>
                  <FuelPip level={c.combustivel} />
                </div>
                {probs.length > 0 && <div className="text-xs text-red-600 font-medium mt-2">{probs.join(" · ")}</div>}
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-4">
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Externa</div>
                    <Linha rotulo="Pintura" ok={c.pintura === "OK"} valor={c.pintura === "OK" ? "Sem problemas" : "Riscos/amassados"} obs={c.pinturaObs} />
                    <Linha rotulo="Pneus" ok={c.pneus === "Calibrados"} valor={c.pneus} obs={c.pneusObs} />
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-xs text-slate-500">Limpeza</span><CondBadge c={c.externoLimpeza} />
                    </div>
                    <Linha rotulo="Avaria" ok={!c.avariaExterna} valor={c.avariaExterna ? "Sim" : "Não"} obs={c.avariaExternaObs} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1">Interna</div>
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                      <span className="text-xs text-slate-500">Limpeza</span><CondBadge c={c.internoLimpeza} />
                    </div>
                    <Linha rotulo="Avaria no porta-malas" ok={c.portaMalas === "OK"} valor={c.portaMalas === "OK" ? "Não" : "Sim"} obs={c.portaMalasObs} />
                    <Linha rotulo="Avaria" ok={!c.avariaInterna} valor={c.avariaInterna ? "Sim" : "Não"} obs={c.avariaInternaObs} />
                  </div>
                  {c.observacoes && <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3">{c.observacoes}</p>}

                  <div>
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-2">Fotos</div>
                    {f === "carregando" ? (
                      <p className="text-xs text-slate-400">Carregando fotos...</p>
                    ) : f && f.length ? (
                      <div className="grid grid-cols-4 gap-2">
                        {f.map((src, i) => (
                          <button key={i} type="button" onClick={() => setZoom(src)} className="aspect-square rounded-lg overflow-hidden bg-slate-100">
                            <img src={src} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">Sem fotos.</p>
                    )}
                  </div>

                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => { if (window.confirm(`Excluir o checklist do ${c.vehicle} de ${fmt(c.data)}? Essa ação não pode ser desfeita.`)) onDelete(c.id) }}
                      className="w-full text-xs font-bold text-red-500 border border-red-200 rounded-xl py-2.5 hover:bg-red-50"
                    >
                      Excluir checklist
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {lista.length === 0 && <p className="text-center text-slate-400 text-sm py-10 md:col-span-2">Nenhum checklist encontrado.</p>}
      </div>
      {lista.length > limite && (
        <button type="button" onClick={() => setLimite((l) => l + 30)} className="w-full mt-4 text-sm font-semibold text-slate-600 border border-slate-200 bg-white rounded-xl py-3 hover:bg-slate-50">
          Mostrar mais ({lista.length - limite} restantes)
        </button>
      )}
      <Lightbox src={zoom} onClose={() => setZoom(null)} />
    </div>
  )
}
