import { createContext, useContext, useEffect, useState, useCallback } from "react"
import type { Session } from "@supabase/supabase-js"
import { supabase } from "./supabaseClient"
import type { Nivel, Perfil } from "../types"

// ─── O que cada nível pode fazer ─────────────────────────────────────────────
// comum      → saída/devolução de veículos, pedir gás, ver o que está em campo
// conferente → tudo do comum + checklist diário + históricos + marcar gás recebido/movimentado
// admin      → tudo + gestão de usuários + excluir registros + saída em nome de outra pessoa
export function permissoes(nivel: Nivel | undefined) {
  return {
    verHistorico:       nivel === "conferente" || nivel === "admin",
    fazerChecklist:     nivel === "conferente" || nivel === "admin",
    conferirGlp:        nivel === "conferente" || nivel === "admin",
    excluirRegistros:   nivel === "admin",
    gerirUsuarios:      nivel === "admin",
    saidaPorOutro:      nivel === "admin",
    // Comum e conferente saem do app automaticamente depois de registrar uma devolução.
    sairAposDevolucao:  nivel !== "admin",
  }
}

export type Permissoes = ReturnType<typeof permissoes>

export const NIVEL_LABEL: Record<Nivel, string> = {
  comum: "Usuário Comum",
  conferente: "Conferente",
  admin: "Administrador",
}

interface AuthState {
  session: Session | null
  perfil: Perfil | null
  carregando: boolean
  aviso: string | null
  entrar: (email: string, senha: string) => Promise<string | null>
  sair: (aviso?: string) => Promise<void>
  limparAviso: () => void
}

const AuthContext = createContext<AuthState | null>(null)

async function buscarPerfil(userId: string): Promise<Perfil | null> {
  const { data, error } = await supabase
    .from("perfis")
    .select("id, nome, email, nivel, ativo")
    .eq("id", userId)
    .maybeSingle()
  if (error) throw error
  return (data as Perfil) ?? null
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)

  const sair = useCallback(async (msg?: string) => {
    if (msg) setAviso(msg)
    await supabase.auth.signOut()
    setSession(null)
    setPerfil(null)
  }, [])

  // Carrega o perfil sempre que a sessão muda. Sem perfil ativo, não entra.
  const aplicarSessao = useCallback(async (s: Session | null) => {
    setSession(s)
    if (!s) {
      setPerfil(null)
      setCarregando(false)
      return
    }
    try {
      const p = await buscarPerfil(s.user.id)
      if (!p || !p.ativo) {
        await sair("Seu usuário não tem acesso liberado. Fale com o administrador.")
      } else {
        setPerfil(p)
      }
    } catch {
      setAviso("Não foi possível carregar seu perfil. Verifique a internet e tente de novo.")
      await supabase.auth.signOut()
      setSession(null)
      setPerfil(null)
    } finally {
      setCarregando(false)
    }
  }, [sair])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => aplicarSessao(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      // Só reage a entrada/saída. Renovação de token não precisa recarregar o perfil.
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        // setTimeout evita chamar o Supabase de dentro do próprio callback (recomendação da biblioteca).
        setTimeout(() => aplicarSessao(s), 0)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [aplicarSessao])

  async function entrar(email: string, senha: string): Promise<string | null> {
    setAviso(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: senha })
    if (!error) return null
    if (/invalid login credentials/i.test(error.message)) return "E-mail ou senha incorretos."
    if (/banned/i.test(error.message)) return "Seu usuário está desativado. Fale com o administrador."
    if (/fetch|network/i.test(error.message)) return "Sem conexão com a internet."
    return error.message
  }

  return (
    <AuthContext.Provider
      value={{ session, perfil, carregando, aviso, entrar, sair, limparAviso: () => setAviso(null) }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>")
  return ctx
}
