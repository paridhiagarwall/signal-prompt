-- SignalPrompt: core schema for cloud-synced prompts and preferences.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).

create extension if not exists pgcrypto;

-- ── prompts ─────────────────────────────────────────────────────────────────
create table if not exists public.prompts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  title        text not null,
  category     text not null,
  target_model text not null,
  detail       text not null,
  markdown     text not null,
  sections     jsonb not null default '[]'::jsonb,
  source_refs  jsonb not null default '[]'::jsonb,
  warnings     jsonb not null default '[]'::jsonb,
  mode         text not null default 'demo',
  version      integer not null default 1,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists prompts_user_id_updated_at_idx
  on public.prompts (user_id, updated_at desc);

alter table public.prompts enable row level security;

create policy "prompts_select_own" on public.prompts
  for select using (auth.uid() = user_id);
create policy "prompts_insert_own" on public.prompts
  for insert with check (auth.uid() = user_id);
create policy "prompts_update_own" on public.prompts
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "prompts_delete_own" on public.prompts
  for delete using (auth.uid() = user_id);

-- ── prompt_versions ─────────────────────────────────────────────────────────
-- A snapshot is written on every insert and on every markdown-changing update,
-- so "Create a new version" / reopening prior versions has real history behind it.
create table if not exists public.prompt_versions (
  id         uuid primary key default gen_random_uuid(),
  prompt_id  uuid not null references public.prompts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  version    integer not null,
  markdown   text not null,
  created_at timestamptz not null default now(),
  unique (prompt_id, version)
);

create index if not exists prompt_versions_prompt_id_idx
  on public.prompt_versions (prompt_id, version desc);

alter table public.prompt_versions enable row level security;

create policy "prompt_versions_select_own" on public.prompt_versions
  for select using (auth.uid() = user_id);
-- No insert/update/delete policies for prompt_versions: rows are written only by
-- the trigger below (as the table owner), never directly by a client.

-- ── user_preferences ────────────────────────────────────────────────────────
create table if not exists public.user_preferences (
  user_id               uuid primary key references auth.users(id) on delete cascade,
  default_target_model  text not null default 'claude',
  default_category      text not null default 'general',
  default_detail        text not null default 'standard',
  theme                 text not null default 'system',
  updated_at            timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

create policy "user_preferences_select_own" on public.user_preferences
  for select using (auth.uid() = user_id);
create policy "user_preferences_insert_own" on public.user_preferences
  for insert with check (auth.uid() = user_id);
create policy "user_preferences_update_own" on public.user_preferences
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_preferences_delete_own" on public.user_preferences
  for delete using (auth.uid() = user_id);

-- ── triggers: updated_at + version bump + version snapshot ────────────────
create or replace function public.prompts_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  if new.markdown is distinct from old.markdown then
    new.version = old.version + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists prompts_before_update on public.prompts;
create trigger prompts_before_update
  before update on public.prompts
  for each row execute function public.prompts_before_update();

create or replace function public.prompts_snapshot_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') or (new.version is distinct from old.version) then
    insert into public.prompt_versions (prompt_id, user_id, version, markdown)
    values (new.id, new.user_id, new.version, new.markdown)
    on conflict (prompt_id, version) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists prompts_snapshot_version on public.prompts;
create trigger prompts_snapshot_version
  after insert or update on public.prompts
  for each row execute function public.prompts_snapshot_version();
