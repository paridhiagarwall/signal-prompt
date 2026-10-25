-- SignalPrompt: project memory — recurring facts remembered per project and
-- auto-included as context for new prompts generated within that project.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).

create table if not exists public.project_memory (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  content    text not null,
  created_at timestamptz not null default now()
);

create index if not exists project_memory_project_id_idx
  on public.project_memory (project_id, created_at desc);

alter table public.project_memory enable row level security;

create policy "project_memory_select_own" on public.project_memory
  for select using (auth.uid() = user_id);
create policy "project_memory_insert_own" on public.project_memory
  for insert with check (auth.uid() = user_id);
create policy "project_memory_delete_own" on public.project_memory
  for delete using (auth.uid() = user_id);
-- No update policy: a fact is deleted and re-added to change it, not edited in place.
