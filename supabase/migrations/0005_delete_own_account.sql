-- SignalPrompt: self-service account deletion.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- The client-side anon/authenticated key can never delete rows from auth.users
-- directly (that needs the service-role key, which this app never holds on the
-- client or server). Instead, a SECURITY DEFINER function runs with the
-- privileges of its owner (postgres) but only ever targets auth.uid() — the
-- caller's own row — so it's safe to grant to every authenticated user.
--
-- Deleting the auth.users row cascades to every table that references it
-- with `on delete cascade` (prompts, prompt_versions, user_preferences,
-- projects, project_memory as of this migration), so one call wipes all of
-- a user's data along with their login.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;
