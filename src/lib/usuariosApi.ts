import { supabase } from "./supabaseClient"
import type { Nivel, Perfil } from "../types"

// Todas as operações de usuário passam pela função de servidor "admin-usuarios",
// que confere se quem chama é administrador. A senha nunca fica guardada no app.

export interface UsuarioAdmin extends Perfil {
  created_at: string
  ultimo_acesso: string | null
}

async function chamar<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-usuarios", { body })
  if (error) {
    // Tenta ler a mensagem de erro que a função devolveu.
    const ctx = (error as { context?: Response }).context
    let msg: string | null = null
    if (ctx && typeof ctx.json === "function") {
      try {
        const j = await ctx.json()
        if (j?.erro) msg = String(j.erro)
      } catch {
        // resposta sem JSON: usa a mensagem genérica abaixo
      }
    }
    if (msg) throw new Error(msg)
    throw new Error("Não foi possível falar com o servidor. Verifique a internet.")
  }
  if (data?.erro) throw new Error(data.erro)
  return data as T
}

export async function listarUsuarios(): Promise<UsuarioAdmin[]> {
  const r = await chamar<{ usuarios: UsuarioAdmin[] }>({ acao: "listar" })
  return r.usuarios ?? []
}

export function criarUsuario(d: { nome: string; email: string; senha: string; nivel: Nivel }) {
  return chamar<{ ok: true; id: string }>({ acao: "criar", ...d })
}

export function redefinirSenha(id: string, senha: string) {
  return chamar<{ ok: true }>({ acao: "redefinir_senha", id, senha })
}

export function atualizarUsuario(id: string, d: Partial<{ nome: string; nivel: Nivel; ativo: boolean }>) {
  return chamar<{ ok: true }>({ acao: "atualizar", id, ...d })
}

export function excluirUsuario(id: string) {
  return chamar<{ ok: true }>({ acao: "excluir", id })
}

// Lista de pessoas ativas para o admin escolher o condutor ao registrar uma saída
// em nome de outra pessoa (lê direto da tabela; a regra do banco só libera para admin).
export async function listarPessoasAtivas(): Promise<Pick<Perfil, "id" | "nome">[]> {
  const { data, error } = await supabase.from("perfis").select("id, nome").eq("ativo", true).order("nome")
  if (error) throw error
  return data ?? []
}

// Senha aleatória fácil de ditar (sem letras parecidas como l/1 e O/0).
export function gerarSenha(tamanho = 8) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789"
  const arr = new Uint32Array(tamanho)
  crypto.getRandomValues(arr)
  return Array.from(arr, (n) => chars[n % chars.length]).join("")
}
