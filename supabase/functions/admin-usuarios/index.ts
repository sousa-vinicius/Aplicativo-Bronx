// Função de servidor (Supabase Edge Function) para a gestão de usuários do app Bronx.
// Roda no servidor do Supabase com a chave secreta, que NUNCA vai para o navegador.
// Só atende quem estiver logado com um perfil de nível "admin".
//
// Publicar (no computador, dentro da pasta do projeto):
//   supabase functions deploy admin-usuarios --no-verify-jwt
// (O "--no-verify-jwt" é porque a própria função confere o login logo abaixo.)

import { createClient } from "jsr:@supabase/supabase-js@2"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

const NIVEIS = ["comum", "conferente", "admin"]

function resposta(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  })
}

function erro(mensagem: string, status = 400) {
  return resposta({ erro: mensagem }, status)
}

// Chave de servidor: usa as chaves novas (SUPABASE_SECRET_KEYS) e, se não houver,
// a chave antiga (SUPABASE_SERVICE_ROLE_KEY).
function chaveSecreta(): string {
  const novas = Deno.env.get("SUPABASE_SECRET_KEYS")
  if (novas) {
    try {
      const obj = JSON.parse(novas) as Record<string, string>
      const primeira = obj.default ?? Object.values(obj)[0]
      if (primeira) return primeira
    } catch {
      // formato inesperado: cai para a chave antiga
    }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS })
  if (req.method !== "POST") return erro("Método não permitido", 405)

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    chaveSecreta(),
    { auth: { persistSession: false, autoRefreshToken: false } },
  )

  // ── Quem está chamando? Precisa estar logado e ser admin ativo.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!token) return erro("Faça login novamente.", 401)
  const { data: authData, error: authErr } = await admin.auth.getUser(token)
  if (authErr || !authData?.user) return erro("Sessão expirada. Faça login novamente.", 401)
  const chamadorId = authData.user.id

  const { data: chamador } = await admin
    .from("perfis")
    .select("nivel, ativo")
    .eq("id", chamadorId)
    .maybeSingle()
  if (!chamador || !chamador.ativo || chamador.nivel !== "admin") {
    return erro("Apenas administradores podem gerenciar usuários.", 403)
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return erro("Requisição inválida.")
  }
  const acao = String(body.acao ?? "")

  try {
    // ── Listar usuários
    if (acao === "listar") {
      const { data: perfis, error } = await admin.from("perfis").select("*").order("nome")
      if (error) throw error
      const { data: lista } = await admin.auth.admin.listUsers({ perPage: 1000 })
      const ultimoAcesso = new Map((lista?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]))
      return resposta({
        usuarios: (perfis ?? []).map((p) => ({ ...p, ultimo_acesso: ultimoAcesso.get(p.id) ?? null })),
      })
    }

    // ── Criar usuário
    if (acao === "criar") {
      const nome = String(body.nome ?? "").trim()
      const email = String(body.email ?? "").trim().toLowerCase()
      const senha = String(body.senha ?? "")
      const nivel = String(body.nivel ?? "comum")
      if (!nome) return erro("Informe o nome.")
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro("E-mail inválido.")
      if (senha.length < 6) return erro("A senha precisa ter pelo menos 6 caracteres.")
      if (!NIVEIS.includes(nivel)) return erro("Nível de acesso inválido.")

      const { data: criado, error: criarErr } = await admin.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { nome },
      })
      if (criarErr) {
        if (/already|registered|exists/i.test(criarErr.message)) return erro("Já existe um usuário com esse e-mail.")
        throw criarErr
      }

      const { error: perfilErr } = await admin
        .from("perfis")
        .insert({ id: criado.user.id, nome, email, nivel })
      if (perfilErr) {
        // Desfaz a criação do login para não deixar um usuário sem perfil.
        await admin.auth.admin.deleteUser(criado.user.id)
        throw perfilErr
      }
      return resposta({ ok: true, id: criado.user.id })
    }

    const id = String(body.id ?? "")
    if (!id) return erro("Usuário não informado.")

    // ── Redefinir senha
    if (acao === "redefinir_senha") {
      const senha = String(body.senha ?? "")
      if (senha.length < 6) return erro("A senha precisa ter pelo menos 6 caracteres.")
      const { error } = await admin.auth.admin.updateUserById(id, { password: senha })
      if (error) throw error
      return resposta({ ok: true })
    }

    // ── Alterar nome, nível ou ativar/desativar
    if (acao === "atualizar") {
      const mudancas: Record<string, unknown> = {}
      if (typeof body.nome === "string" && body.nome.trim()) mudancas.nome = body.nome.trim()
      if (typeof body.nivel === "string") {
        if (!NIVEIS.includes(body.nivel)) return erro("Nível de acesso inválido.")
        if (id === chamadorId && body.nivel !== "admin") return erro("Você não pode tirar o seu próprio acesso de administrador.")
        mudancas.nivel = body.nivel
      }
      if (typeof body.ativo === "boolean") {
        if (id === chamadorId && !body.ativo) return erro("Você não pode desativar o seu próprio usuário.")
        mudancas.ativo = body.ativo
        // Desativado: bloqueia o login e derruba as sessões abertas.
        const { error } = await admin.auth.admin.updateUserById(id, {
          ban_duration: body.ativo ? "none" : "876000h",
        })
        if (error) throw error
      }
      if (Object.keys(mudancas).length === 0) return erro("Nada para alterar.")
      const { error } = await admin.from("perfis").update(mudancas).eq("id", id)
      if (error) throw error
      return resposta({ ok: true })
    }

    // ── Excluir usuário (os registros feitos por ele continuam no histórico)
    if (acao === "excluir") {
      if (id === chamadorId) return erro("Você não pode excluir o seu próprio usuário.")
      const { error } = await admin.auth.admin.deleteUser(id)
      if (error) throw error
      return resposta({ ok: true })
    }

    return erro("Ação desconhecida.")
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : String(e)
    return erro("Erro no servidor: " + mensagem, 500)
  }
})
