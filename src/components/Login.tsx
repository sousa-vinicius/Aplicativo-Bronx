import { useState } from "react"
import { useAuth } from "../lib/auth"
import { Field, inputCls } from "./ui"

export function Login() {
  const { entrar, aviso, limparAviso } = useAuth()
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [entrando, setEntrando] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (entrando) return
    setErro(null)
    limparAviso()
    setEntrando(true)
    const msg = await entrar(email, senha)
    setEntrando(false)
    if (msg) setErro(msg)
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-5 pt-14 pb-8">
        <div className="max-w-sm mx-auto text-center">
          <h1 className="text-4xl font-bold text-black tracking-tight">BRONX</h1>
          <p className="text-xs text-slate-400 mt-2 font-bold tracking-widest uppercase" style={{ fontFamily: "var(--font-mono)" }}>
            Sistema Operacional
          </p>
        </div>
      </header>

      <main className="flex-1 px-5">
        <div className="max-w-sm mx-auto bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1" style={{ fontFamily: "var(--font-display)" }}>Entrar</h2>
          <p className="text-sm text-slate-400 mb-6">Use o e-mail e a senha cadastrados pelo administrador.</p>

          {aviso && (
            <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-xl px-4 py-3">
              {aviso}
            </div>
          )}
          {erro && (
            <div className="mb-5 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-4 py-3">
              {erro}
            </div>
          )}

          <form onSubmit={submit} className="space-y-5">
            <Field label="E-mail" required>
              <input
                required
                type="email"
                inputMode="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nome@bronximper.com.br"
                className={inputCls}
              />
            </Field>

            <Field label="Senha" required>
              <div className="relative">
                <input
                  required
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className={`${inputCls} pr-20`}
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-700"
                >
                  {mostrarSenha ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </Field>

            <button
              type="submit"
              disabled={entrando}
              className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl hover:bg-slate-800 active:scale-[0.98] transition-all text-sm tracking-widest disabled:opacity-50"
            >
              {entrando ? "ENTRANDO..." : "ENTRAR"}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-6">
            Esqueceu a senha? Peça ao administrador para criar uma nova.
          </p>
        </div>
      </main>

      <footer className="px-5 py-8" />
    </div>
  )
}
