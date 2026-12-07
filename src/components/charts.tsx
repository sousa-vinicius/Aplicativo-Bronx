import { useState } from "react"

// Gráficos leves feitos à mão (sem biblioteca), no padrão visual do app.
// Cores: série única em azul; quando há duas categorias, azul + laranja
// (paleta validada para daltonismo; o laranja sempre vem com rótulo visível).

export const SERIE_1 = "#257de0"
export const SERIE_2 = "#f47230"

export interface Ponto {
  label: string
  value: number
  detalhe?: string
}

const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 })
export const num = (v: number) => nf.format(v)

export function Cartao({ titulo, subtitulo, children, className = "" }: {
  titulo: string
  subtitulo?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`bg-white rounded-2xl border border-slate-200 p-4 md:p-5 ${className}`}>
      <h3 className="text-sm font-bold text-slate-800">{titulo}</h3>
      {subtitulo && <p className="text-xs text-slate-400 mt-0.5">{subtitulo}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function Indicador({ valor, rotulo, detalhe }: { valor: string; rotulo: string; detalhe?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <div className="text-2xl md:text-3xl font-bold text-slate-900 leading-none" style={{ fontFamily: "var(--font-display)" }}>
        {valor}
      </div>
      <div className="text-xs font-semibold text-slate-500 mt-2">{rotulo}</div>
      {detalhe && <div className="text-xs text-slate-400 mt-0.5">{detalhe}</div>}
    </div>
  )
}

function Vazio() {
  return <p className="text-sm text-slate-400 py-6 text-center">Sem dados no filtro atual.</p>
}

// Barras horizontais com rótulo e valor visíveis. Clique em uma barra para filtrar
// (quando onSelect for passado). Passar o mouse mostra o valor e a participação.
export function BarrasHorizontais({
  dados,
  unidade = "",
  limite,
  onSelect,
  selecionado,
}: {
  dados: Ponto[]
  unidade?: string
  limite?: number
  onSelect?: (label: string) => void
  selecionado?: string
}) {
  const [hover, setHover] = useState<string | null>(null)
  if (dados.length === 0) return <Vazio />
  const total = dados.reduce((a, d) => a + d.value, 0)
  const lista = limite && dados.length > limite
    ? [...dados.slice(0, limite), { label: `Outros (${dados.length - limite})`, value: dados.slice(limite).reduce((a, d) => a + d.value, 0) }]
    : dados
  const max = Math.max(...lista.map((d) => d.value), 1)

  return (
    <ul className="space-y-2.5">
      {lista.map((d) => {
        const pct = total ? Math.round((d.value / total) * 100) : 0
        const ativo = selecionado === d.label
        const clicavel = !!onSelect && !d.label.startsWith("Outros (")
        return (
          <li key={d.label}>
            <button
              type="button"
              disabled={!clicavel}
              onClick={() => clicavel && onSelect!(d.label)}
              onPointerEnter={() => setHover(d.label)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(d.label)}
              onBlur={() => setHover(null)}
              className={`w-full text-left rounded-lg px-1.5 py-1 -mx-1.5 transition-colors ${clicavel ? "hover:bg-slate-50 cursor-pointer" : "cursor-default"} ${ativo ? "bg-blue-50" : ""}`}
              title={clicavel ? "Clique para filtrar" : undefined}
            >
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className={`truncate ${ativo ? "font-bold text-slate-900" : "text-slate-600"}`}>{d.label}</span>
                <span className="text-slate-800 font-semibold tabular-nums flex-shrink-0">
                  {num(d.value)}{unidade}
                  {hover === d.label && <span className="text-slate-400 font-normal"> · {pct}%{d.detalhe ? ` · ${d.detalhe}` : ""}</span>}
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0)}%`,
                    background: SERIE_1,
                    opacity: hover && hover !== d.label ? 0.55 : 1,
                  }}
                />
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// Colunas verticais (ex.: por mês). Valor em cima de cada coluna; detalhe no hover.
export function Colunas({ dados, unidade = "" }: { dados: Ponto[]; unidade?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  if (dados.length === 0) return <Vazio />
  const max = Math.max(...dados.map((d) => d.value), 1)
  const altura = 160

  return (
    <div>
      <div className="relative" style={{ height: altura + 24 }}>
        {/* linhas de grade discretas */}
        {[0, 0.5, 1].map((f) => (
          <div key={f} className="absolute left-0 right-0 border-t border-slate-100" style={{ bottom: f * altura }} />
        ))}
        <div className="absolute inset-0 flex items-end gap-1.5 md:gap-3">
          {dados.map((d, i) => {
            const h = Math.max((d.value / max) * altura, d.value > 0 ? 3 : 0)
            return (
              <div
                key={d.label}
                className="relative flex-1 flex flex-col items-center justify-end h-full"
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${d.label}: ${num(d.value)}${unidade}`}
              >
                <span className="text-[11px] font-semibold text-slate-700 mb-1 tabular-nums">{d.value ? num(d.value) : ""}</span>
                <div
                  className="w-full max-w-[44px] rounded-t transition-opacity"
                  style={{ height: h, background: SERIE_1, opacity: hover !== null && hover !== i ? 0.55 : 1 }}
                />
                {hover === i && d.detalhe && (
                  <div className="absolute bottom-full mb-1 z-10 whitespace-nowrap bg-slate-900 text-white text-xs rounded-lg px-2.5 py-1.5 shadow-lg pointer-events-none">
                    <strong>{num(d.value)}{unidade}</strong> <span className="text-slate-300">· {d.label}</span>
                    <div className="text-slate-300">{d.detalhe}</div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex gap-1.5 md:gap-3 mt-1.5 border-t border-slate-200 pt-1.5">
        {dados.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[11px] text-slate-500 truncate">{d.label}</div>
        ))}
      </div>
    </div>
  )
}

// Barra 100% com duas partes (ex.: Limpo × Sujo) e legenda com valores.
export function BarraDividida({ a, b }: { a: Ponto; b: Ponto }) {
  const total = a.value + b.value
  if (total === 0) return <Vazio />
  const pa = Math.round((a.value / total) * 100)
  const pb = 100 - pa
  return (
    <div>
      <div className="flex h-4 rounded-full overflow-hidden gap-[2px] bg-white">
        {a.value > 0 && <div style={{ width: `${pa}%`, background: SERIE_1 }} title={`${a.label}: ${a.value} (${pa}%)`} />}
        {b.value > 0 && <div style={{ width: `${pb}%`, background: SERIE_2 }} title={`${b.label}: ${b.value} (${pb}%)`} />}
      </div>
      <div className="flex items-center justify-between mt-3 text-xs">
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIE_1 }} />
          {a.label} <strong className="text-slate-900">{a.value}</strong> <span className="text-slate-400">({pa}%)</span>
        </span>
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: SERIE_2 }} />
          {b.label} <strong className="text-slate-900">{b.value}</strong> <span className="text-slate-400">({pb}%)</span>
        </span>
      </div>
    </div>
  )
}
