-- SignalPrompt: ledger for Razorpay Standard Checkout orders/payments.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- One row per order created server-side; updated to "paid" only after the
-- backend independently recomputes the HMAC-SHA256 signature and it matches
-- (see /api/razorpay/verify-payment) — the client's claim of success is
-- never trusted on its own.

create table if not exists public.payments (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  razorpay_order_id  text not null unique,
  razorpay_payment_id text,
  amount             integer not null check (amount >= 100), -- paise
  currency           text not null default 'INR',
  receipt            text not null,
  status             text not null default 'created' check (status in ('created', 'paid', 'failed')),
  created_at         timestamptz not null default now(),
  verified_at        timestamptz
);

create index if not exists payments_user_id_idx on public.payments (user_id);

alter table public.payments enable row level security;

-- This app has no service-role key configured (see .env.example) — the two
-- Razorpay route handlers run as the signed-in user's own session, so writes
-- go through these ordinary per-row policies rather than bypassing RLS.
create policy "payments_select_own" on public.payments
  for select using (auth.uid() = user_id);
create policy "payments_insert_own" on public.payments
  for insert with check (auth.uid() = user_id);
create policy "payments_update_own" on public.payments
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
