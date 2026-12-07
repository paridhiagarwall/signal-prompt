-- SignalPrompt: real recurring billing via Razorpay Subscriptions.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- `subscriptions` is an append-only ledger — one row per Razorpay
-- subscription ever created for a user (a user can cancel and resubscribe).
-- `user_plans` stays the single "what plan is this user on right now" row
-- (see 0011/0013); it gains 3 columns so getPlanStatus() can tell a
-- subscription apart from the older one-time-charge flow. Every existing
-- user_plans row defaults auto_renews/cancel_at_period_end to false and
-- razorpay_subscription_id to null, which is exactly the correct value for
-- a pre-existing fixed-window plan — no backfill needed.

create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  razorpay_subscription_id text not null unique,
  razorpay_plan_id         text not null,
  plan_id                  text not null check (plan_id in ('pro', 'ultimate')),
  billing_cycle            text not null check (billing_cycle in ('monthly', 'annual')),
  -- Razorpay's own subscription.status values, mirrored verbatim (not
  -- remapped) so a Dashboard lookup by status string always matches:
  -- created | authenticated | active | paused | halted | cancelled | completed | expired
  status                   text not null default 'created',
  current_period_end       timestamptz,
  cancel_at_period_end      boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);

alter table public.subscriptions enable row level security;

-- Insert happens from the user's own session (create-subscription route,
-- same pattern as payments); updates from the webhook happen via the
-- service-role client (src/lib/supabase/service.ts), which bypasses RLS the
-- same way it already does for payments/user_plans.
create policy "subscriptions_select_own" on public.subscriptions
  for select using (auth.uid() = user_id);
create policy "subscriptions_insert_own" on public.subscriptions
  for insert with check (auth.uid() = user_id);
create policy "subscriptions_update_own" on public.subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.user_plans
  add column if not exists razorpay_subscription_id text
    references public.subscriptions(razorpay_subscription_id),
  add column if not exists auto_renews boolean not null default false,
  add column if not exists cancel_at_period_end boolean not null default false;
