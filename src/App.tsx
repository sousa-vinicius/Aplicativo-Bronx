import { useState, useEffect, lazy, Suspense } from "react"
import { useAuth, permissoes, NIVEL_LABEL } from "./lib/auth"
import { Login } from "./components/Login"
import { Shell, secoesVisiveis, type Secao } from "./components/Shell"
import type { TipoHistorico } from "./HistoricoPage"

const Frotas = lazy(() => import("./Frotas"))
const Glp = lazy(() => import("./Glp"))
const Usuarios = lazy(() => import("./Usuarios"))
const HistoricoPage = lazy(() => import("./HistoricoPage"))
const Checklist = lazy(() => import("./Checklist"))

const Carregando = () => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-400 text-sm">Carregando...</div>
)

interface Cartao {
  id: Secao
  label: string
  sublabel: string
  description: string
  accent: string
  tag: string
}

const CARTOES: Cartao[] = [
  {
    id: "frotas",
    label: "Frotas",
    sublabel: "Gestão de Veículos",
    description: "Registrar retirada e devolução de veículos e ver quais estão em campo.",
    accent: "amber",
    tag: "VEÍCULOS",
  },
  {
    id: "glp",
    label: "Solicitação GLP",
    sublabel: "Gás Liquefeito de Petróleo",
    description: "Pedir gás por obra, fornecedor, quantidade e etapa do serviço.",
    accent: "orange",
    tag: "GLP",
  },
  {
    id: "checklist",
    label: "Checklist",
    sublabel: "Verificação Diária",
    description: "Checklist diário de inspeção e checklist semanal de controle e conservação dos veículos, com fotos e aprovação.",
    accent: "emerald",
    tag: "CONFERÊNCIA",
  },
  {
    id: "historico",
    label: "Histórico",
    sublabel: "Relatórios e Gráficos",
    description: "Todo o histórico de frota e de gás, com filtros por pessoa, veículo, obra e data.",
    accent: "blue",
    tag: "RELATÓRIOS",
  },
  {
    id: "usuarios",
    label: "Usuários",
    sublabel: "Gestão de Acessos",
    description: "Criar, consultar e excluir logins, redefinir senhas e definir o nível de acesso.",
    accent: "slate",
    tag: "ADMIN",
  },
]

const ACCENT: Record<string, { tag: string; bar: string }> = {
  amber:  { tag: "text-amber-500",  bar: "bg-amber-400" },
  orange: { tag: "text-orange-500", bar: "bg-orange-400" },
  blue:   { tag: "text-blue-600",   bar: "bg-blue-500" },
  emerald:{ tag: "text-emerald-600", bar: "bg-emerald-500" },
  slate:  { tag: "text-slate-500",  bar: "bg-slate-500" },
}

function Inicio({ nome, nivel, secoes, onAbrir, onSair }: {
  nome: string
  nivel: keyof typeof NIVEL_LABEL
  secoes: Secao[]
  onAbrir: (s: Secao) => void
  onSair: () => void
}) {
  const cartoes = CARTOES.filter((c) => secoes.includes(c.id))
  const primeiroNome = nome.split(/\s+/)[0]
  return (
    <div className="app-sticky-header px-4 md:px-8 pb-10">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-4 pt-4 md:pt-8 pb-6">
          <div>
            <div className="text-xs font-bold tracking-widest text-slate-400 uppercase" style={{ fontFamily: "var(--font-mono)" }}>
              Bronx · Sistema Operacional
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 mt-1" style={{ fontFamily: "var(--font-display)" }}>
              Olá, {primeiroNome}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">{NIVEL_LABEL[nivel]}</p>
          </div>
          {/* No computador o "Sair" fica na barra lateral */}
          <button
            onClick={onSair}
            className="md:hidden text-xs font-semibold text-slate-500 bg-white border border-slate-200 rounded-full px-3.5 py-2"
          >
            Sair
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
          {cartoes.map((c) => (
            <button
              key={c.id}
              onClick={() => onAbrir(c.id)}
              className="group relative text-left rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-md hover:border-slate-300 active:scale-[0.98] transition-all overflow-hidden"
            >
              <div className={`absolute top-0 left-0 right-0 h-0.5 opacity-0 group-hover:opacity-100 transition-opacity ${ACCENT[c.accent].bar}`} />
              <span className={`text-xs font-bold tracking-widest ${ACCENT[c.accent].tag}`} style={{ fontFamily: "var(--font-mono)" }}>
                {c.tag}
              </span>
              <h2 className="text-lg font-bold text-slate-900 mt-3" style={{ fontFamily: "var(--font-display)" }}>{c.label}</h2>
              <p className="text-xs text-slate-400 font-medium">{c.sublabel}</p>
              <p className="text-sm text-slate-500 leading-relaxed mt-3">{c.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { session, perfil, carregando, sair } = useAuth()
  const [secao, setSecao] = useState<Secao>("inicio")
  const [tipoHistorico, setTipoHistorico] = useState<TipoHistorico>("frota")

  // Ao sair do app, volta para o início no próximo login.
  useEffect(() => { if (!session) setSecao("inicio") }, [session])
  // Volta ao topo ao trocar de seção.
  useEffect(() => { window.scrollTo(0, 0) }, [secao])

  if (carregando) return <Carregando />
  if (!session || !perfil) return <Login />

  const pode = permissoes(perfil.nivel)
  const secoes = secoesVisiveis(perfil.nivel)
  const atual = secoes.includes(secao) ? secao : "inicio"

  function abrirHistorico(tipo: TipoHistorico) {
    setTipoHistorico(tipo)
    setSecao("historico")
  }

  const confirmarSair = () => { if (window.confirm("Sair do aplicativo?")) sair() }

  return (
    <Shell ativa={atual} onNavegar={setSecao} nome={perfil.nome} nivel={perfil.nivel} onSair={confirmarSair}>
      <Suspense fallback={<Carregando />}>
        {atual === "inicio" && (
          <Inicio nome={perfil.nome} nivel={perfil.nivel} secoes={secoes} onAbrir={setSecao} onSair={confirmarSair} />
        )}
        {atual === "frotas" && <Frotas onAbrirHistorico={pode.verHistorico ? () => abrirHistorico("frota") : undefined} />}
        {atual === "glp" && <Glp onAbrirHistorico={pode.verHistorico ? () => abrirHistorico("gas") : undefined} />}
        {atual === "checklist" && <Checklist onAbrirHistorico={pode.verHistorico ? () => abrirHistorico("checklist") : undefined} />}
        {atual === "historico" && <HistoricoPage tipoInicial={tipoHistorico} />}
        {atual === "usuarios" && <Usuarios />}
      </Suspense>
    </Shell>
  )
}
