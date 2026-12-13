-- ════════════════════════════════════════════════════════════════════════════
--  BRONX — Checklist de Controle de Frota (diário e semanal)
--  Rodar UMA VEZ no painel do Supabase: SQL Editor → New query → colar → Run.
--  Só cria coisas novas. A tabela antiga (frota_checklists) continua como está,
--  para os checklists já feitos seguirem no histórico.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.frota_inspecoes (
  id                   uuid primary key default gen_random_uuid(),
  tipo                 text not null check (tipo in ('diario', 'semanal')),
  vehicle              text not null,
  data                 timestamptz not null default now(),
  semana_inicio        date,                       -- semanal: segunda-feira da semana
  user_id              uuid references auth.users(id) on delete set null default auth.uid(),
  responsavel          text not null,

  km                   integer not null check (km >= 0),
  combustivel          integer check (combustivel in (0, 10, 25, 50, 75, 100)),   -- diário
  obra_destino         text,                                                     -- diário

  -- Respostas dos itens: { "<código do item>": { "r": "OK" | "NC" | "NA", "obs": "..." } }
  itens                jsonb not null default '{}'::jsonb,
  total_nc             integer not null default 0,
  nc_seguranca         integer not null default 0,

  avarias              text,      -- diário: avarias ou irregularidades identificadas
  manutencao           text,      -- diário: necessidade de manutenção
  liberacao            text check (liberacao in ('sim', 'restricao', 'nao')),                     -- diário
  situacao             text check (situacao in ('disponivel', 'restricao', 'indisponivel')),       -- semanal
  pendencias           jsonb not null default '[]'::jsonb,                                         -- semanal
  observacoes          text,
  fotos                text[] not null default '{}',

  -- Aprovação do semanal pelo administrador
  aprovacao            text check (aprovacao in ('pendente', 'aprovado', 'devolvido')),
  aprovado_por         text,
  aprovado_por_id      uuid references auth.users(id) on delete set null,
  aprovado_em          timestamptz,
  comentario_aprovacao text,

  created_at           timestamptz not null default now(),

  check ((tipo = 'diario' and liberacao is not null) or (tipo = 'semanal' and situacao is not null and semana_inicio is not null))
);

create index if not exists frota_inspecoes_tipo_veiculo_data on public.frota_inspecoes (tipo, vehicle, data desc);

alter table public.frota_inspecoes enable row level security;
revoke all on public.frota_inspecoes from anon;

drop policy if exists inspecao_ler     on public.frota_inspecoes;
drop policy if exists inspecao_criar   on public.frota_inspecoes;
drop policy if exists inspecao_alterar on public.frota_inspecoes;
drop policy if exists inspecao_excluir on public.frota_inspecoes;

-- Todos os usuários ativos podem ler (a tela de Frotas mostra o alerta
-- "não liberado no checklist de hoje" para quem vai dar saída).
create policy inspecao_ler on public.frota_inspecoes
  for select to authenticated
  using (public.meu_nivel() is not null);

-- Conferente e administrador fazem os checklists.
create policy inspecao_criar on public.frota_inspecoes
  for insert to authenticated
  with check (
    public.meu_nivel() in ('conferente', 'admin')
    and user_id = auth.uid()
    and (tipo = 'diario' or aprovacao = 'pendente')
  );

-- Aprovar/devolver o semanal e corrigir: só administrador.
create policy inspecao_alterar on public.frota_inspecoes
  for update to authenticated
  using (public.meu_nivel() = 'admin')
  with check (public.meu_nivel() = 'admin');

create policy inspecao_excluir on public.frota_inspecoes
  for delete to authenticated
  using (public.meu_nivel() = 'admin');
