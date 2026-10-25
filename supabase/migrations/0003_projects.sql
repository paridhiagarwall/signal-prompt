-- SignalPrompt: projects/workspaces to group saved prompts.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).

create table if not exists public.projects (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_id_updated_at_idx
  on public.projects (user_id, updated_at desc);

alter table public.projects enable row level security;

create policy "projects_select_own" on public.projects
  for select using (auth.uid() = user_id);
create policy "projects_insert_own" on public.projects
  for insert with check (auth.uid() = user_id);
create policy "projects_update_own" on public.projects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "projects_delete_own" on public.projects
  for delete using (auth.uid() = user_id);

-- Deleting a project ungroups its prompts rather than deleting them.
alter table public.prompts
  add column if not exists project_id uuid references public.projects(id) on delete set null;

create index if not exists prompts_project_id_idx
  on public.prompts (project_id);
