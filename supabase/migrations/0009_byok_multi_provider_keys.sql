-- SignalPrompt: one BYOK key per provider, not one key total.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- Until now a user could save exactly one BYOK key (user_preferences.provider_id/
-- ciphertext/last4), used for every generation regardless of which target model
-- they picked. This replaces that with one row per (user, provider), so
-- generation can pick the key matching the selected target model's provider —
-- see src/lib/supabase/byok-resolve.ts.

create table if not exists public.user_provider_keys (
  user_id        uuid not null references auth.users(id) on delete cascade,
  provider_id    text not null check (
    provider_id in ('anthropic', 'ollama', 'openai', 'openrouter', 'google', 'groq', 'mistral', 'deepseek', 'xai')
  ),
  key_ciphertext text not null,
  key_last4      text not null,
  updated_at     timestamptz not null default now(),
  primary key (user_id, provider_id)
);

alter table public.user_provider_keys enable row level security;

create policy "user_provider_keys_select_own" on public.user_provider_keys
  for select using (auth.uid() = user_id);
create policy "user_provider_keys_insert_own" on public.user_provider_keys
  for insert with check (auth.uid() = user_id);
create policy "user_provider_keys_update_own" on public.user_provider_keys
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_provider_keys_delete_own" on public.user_provider_keys
  for delete using (auth.uid() = user_id);

-- Carry forward any key a user already saved under the old single-key column.
insert into public.user_provider_keys (user_id, provider_id, key_ciphertext, key_last4, updated_at)
select user_id, provider_id, provider_api_key_ciphertext, provider_api_key_last4, now()
from public.user_preferences
where provider_id is not null and provider_api_key_ciphertext is not null
on conflict (user_id, provider_id) do nothing;

alter table public.user_preferences
  drop constraint if exists user_preferences_provider_id_check,
  drop column if exists provider_id,
  drop column if exists provider_api_key_ciphertext,
  drop column if exists provider_api_key_last4;
