import { inputCls } from "./ui"
import { PERIODOS, type Periodo } from "../lib/relatorio"

// ─── Peças de filtro ─────────────────────────────────────────────────────────

export function Seletor({ label, value, onChange, opcoes: ops, todos }: {
  label: string
  value: string
  onChange: (v: string) => void
  opcoes: { value: string; label: string }[]
  todos: string
}) {
  return (
    <label className="block min-w-0">
      <span className="block text-xs font-semibold text-slate-500 mb-1">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputCls} py-2.5 text-sm`}>
        <option value="">{todos}</option>
        {ops.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export function FiltroPeriodo({ periodo, setPeriodo, de, setDe, ate, setAte }: {
  periodo: Periodo; setPeriodo: (p: Periodo) => void
  de: string; setDe: (v: string) => void
  ate: string; setAte: (v: string) => void
}) {
  return (
    <div>
      <span className="block text-xs font-semibold text-slate-500 mb-1">Período</span>
      <div className="flex flex-wrap gap-1.5">
        {PERIODOS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriodo(p.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              periodo === p.id ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            {periodo === p.id && "✓ "}{p.label}
          </button>
        ))}
      </div>
      {periodo === "personalizado" && (
        <div className="grid grid-cols-2 gap-2 mt-2 max-w-sm">
          <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className={`${inputCls} py-2 text-sm`} aria-label="De" />
          <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className={`${inputCls} py-2 text-sm`} aria-label="Até" />
        </div>
      )}
    </div>
  )
}

export function Chip({ texto, onLimpar }: { texto: string; onLimpar: () => void }) {
  return (
    <button type="button" onClick={onLimpar} className="inline-flex items-center gap-1.5 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2.5 py-1 hover:bg-blue-100">
      {texto} <span aria-hidden>✕</span>
    </button>
  )
}

