-- SignalPrompt: track real per-generation cost for the Billing & usage page.
-- Run this once in Supabase Studio → SQL Editor.
--
-- The row is inserted by checkAndConsumeQuota() *before* the provider call
-- (to reserve quota atomically against a race), when the cost isn't known
-- yet — then updated with the real cost right after generation succeeds.
-- Null stays null for the rare case a provider doesn't report cost at all.

alter table public.generation_log add column if not exists cost_usd numeric;
