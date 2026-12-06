-- ════════════════════════════════════════════════════════════════════════════
--  BRONX — Login, níveis de acesso e regras de segurança
--  Rodar UMA VEZ no painel do Supabase: SQL Editor → New query → colar → Run.
--  Pode rodar de novo sem problema (o script é idempotente).
-- ════════════════════════════════════════════════════════════════════════════

-- ─── 1. Perfis de usuário ──────────────────────────────────────────────────
-- Cada login (auth.users) tem um perfil com nome e nível de acesso.
--   comum      → dá saída/devolução de veículos e pede gás; vê o que está em campo
--   conferente → tudo do comum + acesso aos históricos (e marcar gás recebido/movimentado)
--   admin      → tudo + gestão de usuários + excluir registros
create table if not exists public.perfis (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null,
  email      text not null,
  nivel      text not null default 'comum' check (nivel in ('comum', 'conferente', 'admin')),
  ativo      boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.perfis enable row level security;

-- Nível do usuário logado (null se não tiver perfil ou estiver desativado).
-- "security definer" para poder ler a tabela perfis de dentro das regras abaixo.
create or replace function public.meu_nivel()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nivel from public.perfis where id = auth.uid() and ativo
$$;

revoke all on function public.meu_nivel() from public, anon;
grant execute on function public.meu_nivel() to authenticated;

-- ─── 2. Quem fez cada registro ─────────────────────────────────────────────
alter table public.frota_registros
  add column if not exists user_id        uuid references auth.users(id) on delete set null,
  add column if not exists return_user_id uuid references auth.users(id) on delete set null;

alter table public.frota_registros alter column user_id set default auth.uid();

alter table public.glp_solicitacoes
  add column if not exists user_id uuid references auth.users(id) on delete set null;

alter table public.glp_solicitacoes alter column user_id set default auth.uid();

-- Impede o mesmo veículo de ter duas saídas abertas ao mesmo tempo
-- (evita os registros duplicados por clique duplo ou duas pessoas ao mesmo tempo).
create unique index if not exists frota_um_ativo_por_veiculo
  on public.frota_registros (vehicle)
  where status = 'ativo';

-- ─── 3. Remove as regras antigas (que deixavam tudo aberto) ────────────────
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('frota_registros', 'glp_solicitacoes', 'perfis')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table public.frota_registros  enable row level security;
alter table public.glp_solicitacoes enable row level security;

-- Sem login (chave pública "anon"): nenhum acesso.
revoke all on public.frota_registros, public.glp_solicitacoes, public.perfis from anon;

-- ─── 4. Regras: perfis ─────────────────────────────────────────────────────
-- Cada um vê o próprio perfil; o admin vê todos.
-- Criar/alterar/excluir usuários só pela função "admin-usuarios" (servidor).
create policy perfis_ler on public.perfis
  for select to authenticated
  using (id = auth.uid() or public.meu_nivel() = 'admin');

-- ─── 5. Regras: frota ──────────────────────────────────────────────────────
-- Qualquer usuário ativo vê a frota (precisa para saber o que está em campo).
-- O que cada nível enxerga nas telas (histórico etc.) é controlado no app.
create policy frota_ler on public.frota_registros
  for select to authenticated
  using (public.meu_nivel() is not null);

-- Saída: registrada em nome de quem está logado (o admin pode registrar por outra pessoa).
create policy frota_saida on public.frota_registros
  for insert to authenticated
  with check (
    public.meu_nivel() is not null
    and status = 'ativo'
    and (user_id = auth.uid() or public.meu_nivel() = 'admin')
  );

-- Devolução: qualquer usuário ativo devolve um veículo em campo, em seu próprio nome.
-- O admin pode alterar qualquer registro.
create policy frota_devolucao on public.frota_registros
  for update to authenticated
  using (
    public.meu_nivel() = 'admin'
    or (public.meu_nivel() is not null and status = 'ativo')
  )
  with check (
    public.meu_nivel() = 'admin'
    or (public.meu_nivel() is not null and status = 'devolvido' and return_user_id = auth.uid())
  );

-- Excluir: só admin.
create policy frota_excluir on public.frota_registros
  for delete to authenticated
  using (public.meu_nivel() = 'admin');

-- ─── 6. Regras: GLP ────────────────────────────────────────────────────────
create policy glp_ler on public.glp_solicitacoes
  for select to authenticated
  using (public.meu_nivel() is not null);

create policy glp_solicitar on public.glp_solicitacoes
  for insert to authenticated
  with check (
    public.meu_nivel() is not null
    and (user_id = auth.uid() or public.meu_nivel() = 'admin')
  );

-- Marcar "recebido" / "movimentado": conferente e admin.
create policy glp_conferir on public.glp_solicitacoes
  for update to authenticated
  using (public.meu_nivel() in ('conferente', 'admin'))
  with check (public.meu_nivel() in ('conferente', 'admin'));

create policy glp_excluir on public.glp_solicitacoes
  for delete to authenticated
  using (public.meu_nivel() = 'admin');


-- ════════════════════════════════════════════════════════════════════════════
--  PRIMEIRO ADMINISTRADOR
--  1) Authentication → Users → Add user → Create new user
--     (preencha e-mail e senha e marque "Auto Confirm User").
--  2) Troque o e-mail e o nome abaixo, tire os "--" das 4 linhas e rode só elas.
-- ════════════════════════════════════════════════════════════════════════════
-- insert into public.perfis (id, nome, email, nivel)
-- select id, 'Vinicius Sousa', email, 'admin' from auth.users
-- where email = 'seu.email@bronximper.com.br'
-- on conflict (id) do update set nivel = 'admin', ativo = true;
