-- SignalPrompt: billing_cycle for monthly vs. 365-day annual plans.
-- Run this once in Supabase Studio → SQL Editor.

alter table public.user_plans
  add column if not exists billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'annual'));

-- Nullable: the ad-hoc /app/payment-test ₹1 charge has no plan/cycle at all.
alter table public.payments
  add column if not exists billing_cycle text check (billing_cycle in ('monthly', 'annual'));
