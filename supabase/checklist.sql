-- ════════════════════════════════════════════════════════════════════════════
--  BRONX — Checklist diário dos veículos
--  Rodar UMA VEZ no painel do Supabase: SQL Editor → New query → colar → Run.
--  Só cria coisas novas; não altera nenhuma tabela existente.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.frota_checklists (
  id                  uuid primary key default gen_random_uuid(),
  vehicle             text not null,
  data                timestamptz not null default now(),
  user_id             uuid references auth.users(id) on delete set null default auth.uid(),
  conferente          text not null,

  -- Checagem externa
  pintura             text not null check (pintura in ('OK', 'Com problema')),
  pintura_obs         text,
  pneus               text not null check (pneus in ('Calibrados', 'Precisam de calibragem')),
  pneus_obs           text,
  externo_limpeza     text not null check (externo_limpeza in ('Limpo', 'Sujo')),
  avaria_externa      boolean not null default false,
  avaria_externa_obs  text,

  -- Checagem interna
  km                  integer not null check (km >= 0),
  combustivel         integer not null check (combustivel in (0, 10, 25, 50, 75, 100)),
  interno_limpeza     text not null check (interno_limpeza in ('Limpo', 'Sujo')),
  porta_malas         text not null check (porta_malas in ('OK', 'Com problema')),  -- avaria no porta-malas
  porta_malas_obs     text,
  avaria_interna      boolean not null default false,
  avaria_interna_obs  text,

  observacoes         text,
  fotos               text[] not null default '{}',
  created_at          timestamptz not null default now()
);

create index if not exists frota_checklists_veiculo_data on public.frota_checklists (vehicle, data desc);

alter table public.frota_checklists enable row level security;
revoke all on public.frota_checklists from anon;

drop policy if exists checklist_ler     on public.frota_checklists;
drop policy if exists checklist_criar   on public.frota_checklists;
drop policy if exists checklist_alterar on public.frota_checklists;
drop policy if exists checklist_excluir on public.frota_checklists;

-- Conferente e administrador fazem e consultam os checklists.
create policy checklist_ler on public.frota_checklists
  for select to authenticated
  using (public.meu_nivel() in ('conferente', 'admin'));

create policy checklist_criar on public.frota_checklists
  for insert to authenticated
  with check (public.meu_nivel() in ('conferente', 'admin') and user_id = auth.uid());

-- Corrigir ou excluir: só administrador.
create policy checklist_alterar on public.frota_checklists
  for update to authenticated
  using (public.meu_nivel() = 'admin')
  with check (public.meu_nivel() = 'admin');

create policy checklist_excluir on public.frota_checklists
  for delete to authenticated
  using (public.meu_nivel() = 'admin');
