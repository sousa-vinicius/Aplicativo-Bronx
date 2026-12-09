import type { Nivel } from "../types"
import { permissoes, NIVEL_LABEL } from "../lib/auth"

export type Secao = "inicio" | "frotas" | "glp" | "checklist" | "historico" | "usuarios"

// ─── Ícones ──────────────────────────────────────────────────────────────────
const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const }

const ICONES: Record<Secao, React.ReactNode> = {
  inicio: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </svg>
  ),
  frotas: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <path d="M3 13l2-5.5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5L21 13" /><rect x="2.5" y="13" width="19" height="5" rx="1.5" />
      <circle cx="7" cy="18.5" r="1.6" /><circle cx="17" cy="18.5" r="1.6" />
    </svg>
  ),
  glp: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <path d="M12 3c2.5 3.5-3 5-1.8 8.8A4.6 4.6 0 1 0 17.6 13c-1.2 1.8-2.6.6-2-1.2.7-2.6-.9-6.2-3.6-8.8z" />
    </svg>
  ),
  checklist: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" />
      <path d="M8.5 11.5l2 2 4-4M8.5 17h7" />
    </svg>
  ),
  historico: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  usuarios: (
    <svg viewBox="0 0 24 24" className="w-6 h-6" {...s}>
      <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5c1.9.8 3 2.7 3 5.5" />
    </svg>
  ),
}

const ROTULOS: Record<Secao, string> = {
  inicio: "Início",
  frotas: "Frotas",
  glp: "Gás",
  checklist: "Checklist",
  historico: "Histórico",
  usuarios: "Usuários",
}

export function secoesVisiveis(nivel: Nivel): Secao[] {
  const p = permissoes(nivel)
  return [
    "inicio", "frotas", "glp",
    ...(p.fazerChecklist ? (["checklist"] as Secao[]) : []),
    ...(p.verHistorico ? (["historico"] as Secao[]) : []),
    ...(p.gerirUsuarios ? (["usuarios"] as Secao[]) : []),
  ]
}

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase()
}

// ─── Barra lateral (computador) + menu inferior (celular) ────────────────────
export function Shell({
  ativa, onNavegar, nome, nivel, onSair, children,
}: {
  ativa: Secao
  onNavegar: (s: Secao) => void
  nome: string
  nivel: Nivel
  onSair: () => void
  children: React.ReactNode
}) {
  const secoes = secoesVisiveis(nivel)

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Computador: barra lateral fixa à esquerda */}
      <aside className="app-sidebar hidden md:flex fixed inset-y-0 left-0 z-30 w-[84px] flex-col items-center bg-slate-900 text-slate-400">
        <div className="py-5 text-white font-bold tracking-tight text-lg">BX</div>
        <nav className="flex-1 w-full flex flex-col items-center gap-1 px-2">
          {secoes.map((sec) => {
            const on = ativa === sec
            return (
              <button
                key={sec}
                type="button"
                onClick={() => onNavegar(sec)}
                aria-current={on ? "page" : undefined}
                className={`relative w-full flex flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] font-semibold transition-colors ${
                  on ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-slate-200"
                }`}
              >
                {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-amber-400" />}
                {ICONES[sec]}
                {ROTULOS[sec]}
              </button>
            )
          })}
        </nav>
        <div className="w-full px-2 pb-4 flex flex-col items-center gap-2">
          <div
            className="w-10 h-10 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center text-sm font-bold"
            title={`${nome} · ${NIVEL_LABEL[nivel]}`}
          >
            {iniciais(nome)}
          </div>
          <button
            type="button"
            onClick={onSair}
            className="w-full rounded-xl py-2 text-[11px] font-semibold hover:bg-white/5 hover:text-slate-200"
          >
            Sair
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <main className="md:pl-[84px] pb-[76px] md:pb-0">{children}</main>

      {/* Celular: menu fixo embaixo */}
      <nav className="app-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex">
        {secoes.map((sec) => {
          const on = ativa === sec
          return (
            <button
              key={sec}
              type="button"
              onClick={() => onNavegar(sec)}
              aria-current={on ? "page" : undefined}
              className={`flex-1 flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10px] font-semibold ${on ? "text-slate-900" : "text-slate-400"}`}
            >
              <span className={`px-3 py-0.5 rounded-full ${on ? "bg-amber-100" : ""}`}>{ICONES[sec]}</span>
              {ROTULOS[sec]}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

// Cabeçalho padrão das páginas (substitui os cabeçalhos com botão "voltar").
export function PageHeader({
  titulo, subtitulo, children, largura = "max-w-3xl", trilha,
}: {
  titulo: string
  subtitulo?: string
  children?: React.ReactNode
  largura?: string
  trilha?: React.ReactNode
}) {
  return (
    <header className="app-sticky-header bg-white border-b border-slate-200 sticky top-0 z-20">
      <div className={`${largura} mx-auto px-4 md:px-6 pb-3 md:pb-4 flex items-center gap-3 flex-wrap`}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-slate-900 text-lg md:text-xl leading-none" style={{ fontFamily: "var(--font-display)" }}>
              {titulo}
            </h1>
            {trilha}
          </div>
          {subtitulo && (
            <div className="text-xs text-slate-400 mt-1" style={{ fontFamily: "var(--font-mono)" }}>{subtitulo}</div>
          )}
        </div>
        {children}
      </div>
    </header>
  )
}
