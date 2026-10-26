-- SignalPrompt: widen BYOK provider_id to the newly supported providers.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- 0002_byok_provider_keys.sql locked provider_id to ('anthropic', 'ollama').
-- src/lib/ai/provider.ts now supports seven more as BYOK-only options
-- (openai, openrouter, google, groq, mistral, deepseek, xai) — this widens
-- the check constraint to match so saving one of those doesn't fail at the
-- database layer.

alter table public.user_preferences
  drop constraint if exists user_preferences_provider_id_check;

alter table public.user_preferences
  add constraint user_preferences_provider_id_check
  check (
    provider_id is null
    or provider_id in ('anthropic', 'ollama', 'openai', 'openrouter', 'google', 'groq', 'mistral', 'deepseek', 'xai')
  );
