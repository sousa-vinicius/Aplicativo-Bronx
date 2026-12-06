import { useEffect, useState } from "react"
import type { Nivel } from "./types"
import { useAuth, NIVEL_LABEL } from "./lib/auth"
import {
  listarUsuarios, criarUsuario, redefinirSenha, atualizarUsuario, excluirUsuario, gerarSenha,
  type UsuarioAdmin,
} from "./lib/usuariosApi"
import { BackBtn, Field, inputCls } from "./components/ui"
import { fmt } from "./utils"

const NIVEIS: Nivel[] = ["comum", "conferente", "admin"]

const NIVEL_DESC: Record<Nivel, string> = {
  comum: "Saída e devolução de veículos, pedido de gás e ver o que está em campo.",
  conferente: "Tudo do comum + históricos e conferência do gás (recebido/movimentado).",
  admin: "Acesso total: usuários, históricos e exclusão de registros.",
}

const NIVEL_PILL: Record<Nivel, string> = {
  comum: "bg-slate-100 text-slate-600",
  conferente: "bg-blue-100 text-blue-700",
  admin: "bg-amber-100 text-amber-700",
}

type Tela = "lista" | "novo"

// Mostra a senha que acabou de ser definida, para o admin repassar à pessoa.
function SenhaDefinida({ email, senha, onFechar }: { email: string; senha: string; onFechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const texto = `Acesso ao app Bronx\nEndereço: ${location.origin}\nE-mail: ${email}\nSenha: ${senha}`
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" onClick={onFechar}>
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-slate-900 mb-1" style={{ fontFamily: "var(--font-display)" }}>Senha definida</h3>
        <p className="text-sm text-slate-500 mb-4">
          Anote ou copie agora e envie para a pessoa. <strong>Depois de fechar, essa senha não aparece mais.</strong>
        </p>
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-sm space-y-1" style={{ fontFamily: "var(--font-mono)" }}>
          <div><span className="text-slate-400">E-mail:</span> {email}</div>
          <div><span className="text-slate-400">Senha:</span> <strong className="text-slate-900 text-base">{senha}</strong></div>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-5">
          <button
            type="button"
            onClick={async () => {
              try { await navigator.clipboard.writeText(texto); setCopiado(true) } catch { /* sem permissão de copiar */ }
            }}
            className="border border-slate-200 rounded-xl py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copiado ? "Copiado ✓" : "Copiar acesso"}
          </button>
          <button type="button" onClick={onFechar} className="bg-slate-900 text-white rounded-xl py-3 text-sm font-semibold">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

function NovoUsuario({ onCriado, onVoltar }: { onCriado: (email: string, senha: string) => void; onVoltar: () => void }) {
  const [nome, setNome] = useState("")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState(gerarSenha)
  const [nivel, setNivel] = useState<Nivel>("comum")
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    setErro(null)
    setSalvando(true)
    try {
      await criarUsuario({ nome: nome.trim(), email: email.trim().toLowerCase(), senha, nivel })
      onCriado(email.trim().toLowerCase(), senha)
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao criar usuário")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto px-5 pt-6 pb-28">
      <div className="mb-5"><BackBtn onClick={onVoltar} /></div>
      <div className="flex items-center gap-3 mb-1">
        <div className="w-1 h-6 rounded-full bg-slate-900" />
        <h2 className="text-xl font-bold text-slate-900" style={{ fontFamily: "var(--font-display)" }}>Novo usuário</h2>
      </div>
      <p className="text-sm text-slate-400 ml-4 mb-6">A pessoa entra no app com este e-mail e senha.</p>

      {erro && <div className="mb-5 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3">{erro}</div>}

      <form onSubmit={submit} className="space-y-5">
        <Field label="Nome completo" required>
          <input required value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Kassio Ricardo" className={inputCls} />
          <p className="text-xs text-slate-400 mt-1.5">É este nome que aparece nos registros de saída e de gás.</p>
        </Field>

        <Field label="E-mail" required>
          <input required type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@bronximper.com.br" className={inputCls} />
        </Field>

        <Field label="Senha inicial" required>
          <div className="flex gap-2">
            <input required minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} className={inputCls} style={{ fontFamily: "var(--font-mono)" }} />
            <button type="button" onClick={() => setSenha(gerarSenha())} className="px-4 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap">
              Gerar
            </button>
          </div>
          <p className="text-xs text-slate-400 mt-1.5">Mínimo de 6 caracteres.</p>
        </Field>

        <Field label="Nível de acesso" required>
          <div className="space-y-2">
            {NIVEIS.map((n) => (
              <label key={n} className={`flex items-start gap-3 border-2 rounded-xl px-4 py-3 cursor-pointer transition-colors ${nivel === n ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white"}`}>
                <input type="radio" name="nivel" checked={nivel === n} onChange={() => setNivel(n)} className="mt-1" />
                <div>
                  <div className="text-sm font-semibold text-slate-800">{NIVEL_LABEL[n]}</div>
                  <div className="text-xs text-slate-400">{NIVEL_DESC[n]}</div>
                </div>
              </label>
            ))}
          </div>
        </Field>

        <button type="submit" disabled={salvando} className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl hover:bg-slate-800 active:scale-[0.98] transition-all text-sm tracking-widest disabled:opacity-50">
          {salvando ? "CRIANDO..." : "CRIAR USUÁRIO"}
        </button>
      </form>
    </div>
  )
}

export default function Usuarios({ onBack }: { onBack: () => void }) {
  const { perfil } = useAuth()
  const [tela, setTela] = useState<Tela>("lista")
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [busca, setBusca] = useState("")
  const [senhaMostrada, setSenhaMostrada] = useState<{ email: string; senha: string } | null>(null)

  async function recarregar() {
    setCarregando(true)
    try {
      setUsuarios(await listarUsuarios())
      setErro(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar usuários")
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => { recarregar() }, [])

  async function acao(id: string, fn: () => Promise<unknown>) {
    setOcupado(id)
    setErro(null)
    try {
      await fn()
      await recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro")
    } finally {
      setOcupado(null)
    }
  }

  const filtrados = usuarios.filter((u) =>
    (u.nome + " " + u.email).toLowerCase().includes(busca.toLowerCase()),
  )

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="app-sticky-header bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-5 py-4 flex items-center gap-4">
          <button onClick={onBack} className="text-slate-400 hover:text-slate-700 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-slate-900 text-lg leading-none" style={{ fontFamily: "var(--font-display)" }}>Usuários</h1>
            <div className="text-xs text-slate-400 mt-0.5" style={{ fontFamily: "var(--font-mono)" }}>GESTÃO DE ACESSOS</div>
          </div>
        </div>
      </header>

      {tela === "novo" ? (
        <NovoUsuario
          onVoltar={() => setTela("lista")}
          onCriado={(email, senha) => { setSenhaMostrada({ email, senha }); setTela("lista"); recarregar() }}
        />
      ) : (
        <div className="max-w-lg mx-auto px-5 pt-6 pb-24">
          {erro && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3 flex items-center justify-between">
              <span>{erro}</span>
              <button onClick={() => setErro(null)} className="text-red-400 font-bold ml-3">✕</button>
            </div>
          )}

          <button
            onClick={() => setTela("novo")}
            className="w-full bg-slate-900 text-white rounded-2xl p-4 text-left hover:bg-slate-800 active:scale-[0.98] transition-all mb-5"
          >
            <div className="font-bold text-sm" style={{ fontFamily: "var(--font-display)" }}>+ Novo usuário</div>
            <div className="text-xs text-slate-300 mt-0.5">Cadastrar e-mail, senha e nível de acesso</div>
          </button>

          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou e-mail..." className={`${inputCls} mb-4`} />

          <div className="text-xs text-slate-400 mb-3" style={{ fontFamily: "var(--font-mono)" }}>
            {carregando ? "Carregando..." : `${filtrados.length} usuário(s)`}
          </div>

          <div className="space-y-2">
            {filtrados.map((u) => {
              const isOpen = aberto === u.id
              const souEu = u.id === perfil?.id
              const busy = ocupado === u.id
              return (
                <div key={u.id} className={`bg-white rounded-xl border ${u.ativo ? "border-slate-200" : "border-slate-200 opacity-60"}`}>
                  <button type="button" onClick={() => setAberto(isOpen ? null : u.id)} className="w-full text-left px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-800 text-sm truncate">
                        {u.nome} {souEu && <span className="text-slate-400 font-normal">(você)</span>}
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${u.ativo ? NIVEL_PILL[u.nivel] : "bg-red-100 text-red-600"}`}>
                        {u.ativo ? NIVEL_LABEL[u.nivel] : "Desativado"}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">{u.email}</div>
                    <div className="text-xs text-slate-300 mt-0.5" style={{ fontFamily: "var(--font-mono)" }}>
                      Último acesso: {u.ultimo_acesso ? fmt(u.ultimo_acesso) : "nunca"}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-3">
                      <div>
                        <div className="text-xs font-semibold text-slate-500 mb-1.5">Nível de acesso</div>
                        <select
                          value={u.nivel}
                          disabled={busy || souEu}
                          onChange={(e) => acao(u.id, () => atualizarUsuario(u.id, { nivel: e.target.value as Nivel }))}
                          className={inputCls}
                        >
                          {NIVEIS.map((n) => <option key={n} value={n}>{NIVEL_LABEL[n]}</option>)}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const nova = gerarSenha()
                            if (!window.confirm(`Criar uma nova senha para ${u.nome}? A senha atual deixa de funcionar.`)) return
                            acao(u.id, async () => {
                              await redefinirSenha(u.id, nova)
                              setSenhaMostrada({ email: u.email, senha: nova })
                            })
                          }}
                          className="border border-slate-200 rounded-xl py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Nova senha
                        </button>
                        <button
                          type="button"
                          disabled={busy || souEu}
                          onClick={() => acao(u.id, () => atualizarUsuario(u.id, { ativo: !u.ativo }))}
                          className="border border-slate-200 rounded-xl py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {u.ativo ? "Desativar" : "Reativar"}
                        </button>
                      </div>

                      {!souEu && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Excluir o usuário ${u.nome} (${u.email})? Ele não conseguirá mais entrar. Os registros feitos por ele continuam no histórico.`)) {
                              acao(u.id, () => excluirUsuario(u.id))
                            }
                          }}
                          className="w-full text-xs font-bold text-red-500 border border-red-200 rounded-xl py-2.5 hover:bg-red-50 disabled:opacity-50"
                        >
                          Excluir usuário
                        </button>
                      )}
                      {busy && <div className="text-xs text-slate-400 text-center">Salvando...</div>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {senhaMostrada && (
        <SenhaDefinida email={senhaMostrada.email} senha={senhaMostrada.senha} onFechar={() => setSenhaMostrada(null)} />
      )}
    </div>
  )
}
