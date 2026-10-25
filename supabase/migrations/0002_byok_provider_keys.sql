-- SignalPrompt: bring-your-own-key AI provider settings.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- The API key itself is never stored in plaintext: the app encrypts it (AES-256-GCM,
-- BYOK_ENCRYPTION_KEY) before it reaches this column, and only the server ever
-- decrypts it. last4 exists purely so the UI can show "key ending in ••••1234"
-- without ever reading the real key back.

alter table public.user_preferences
  add column if not exists provider_id text,
  add column if not exists provider_api_key_ciphertext text,
  add column if not exists provider_api_key_last4 text;

do $$
begin
  alter table public.user_preferences
    add constraint user_preferences_provider_id_check
    check (provider_id is null or provider_id in ('anthropic', 'ollama'));
exception
  when duplicate_object then null;
end $$;
