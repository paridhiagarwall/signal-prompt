-- SignalPrompt: 3 real plans (Free 17-day trial / Pro / Ultimate) + the usage
-- ledger that enforces their generation limits. Run this once in Supabase
-- Studio → SQL Editor (or via `supabase db push` once linked).
--
-- Free has no row here — its trial window is computed from auth.users.created_at
-- (see src/lib/usage.ts). A row only exists once a user has paid for Pro or
-- Ultimate at least once; it's replaced (not stacked) on repeat payment.

create table if not exists public.user_plans (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  plan_id    text not null check (plan_id in ('pro', 'ultimate')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.user_plans enable row level security;

create policy "user_plans_select_own" on public.user_plans
  for select using (auth.uid() = user_id);
create policy "user_plans_insert_own" on public.user_plans
  for insert with check (auth.uid() = user_id);
create policy "user_plans_update_own" on public.user_plans
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- One row per successful real-AI-provider generation (never per demo-mode
-- generation, which costs nothing) — counted to enforce the active plan's
-- limit. Append-only; nothing ever reads or deletes another user's rows.
create table if not exists public.generation_log (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists generation_log_user_id_created_at_idx on public.generation_log (user_id, created_at);

alter table public.generation_log enable row level security;

create policy "generation_log_select_own" on public.generation_log
  for select using (auth.uid() = user_id);
create policy "generation_log_insert_own" on public.generation_log
  for insert with check (auth.uid() = user_id);

-- Which plan a payment was for (null for the ad-hoc ₹1 /app/payment-test
-- charge, which isn't attached to any plan).
alter table public.payments add column if not exists plan_id text check (plan_id in ('pro', 'ultimate'));
