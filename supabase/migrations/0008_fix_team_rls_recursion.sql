-- SignalPrompt: fix "infinite recursion detected in policy for relation
-- team_members". Run this once in Supabase Studio → SQL Editor.
--
-- 0006_teams.sql's team_members policies checked membership with a plain
-- `EXISTS (SELECT 1 FROM team_members ...)` subquery on team_members itself.
-- Postgres re-applies a table's own RLS policies to a subquery against that
-- same table, which re-triggers the identical EXISTS — forever. Every other
-- policy that queried team_members to check membership (teams_select_member,
-- team_invites_select/insert/delete_owner) hit the same recursion
-- indirectly, since it's team_members' own select policy that never
-- terminates, not those tables' own policies.
--
-- Fix: move the membership/role check into SECURITY DEFINER functions. A
-- SECURITY DEFINER function runs as its owner (here, whatever role runs this
-- migration — normally the table owner in Supabase's SQL editor), and a
-- table's owner always bypasses that table's own RLS — so the lookup inside
-- the function doesn't re-trigger team_members' policies, and the recursion
-- never starts.

create or replace function public.is_team_member(p_team_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = p_user_id
  );
$$;

create or replace function public.is_team_owner(p_team_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.team_members
    where team_id = p_team_id and user_id = p_user_id and role = 'owner'
  );
$$;

grant execute on function public.is_team_member(uuid, uuid) to authenticated;
grant execute on function public.is_team_owner(uuid, uuid) to authenticated;

drop policy if exists "team_members_select_fellow_member" on public.team_members;
create policy "team_members_select_fellow_member" on public.team_members
  for select using (public.is_team_member(team_id, auth.uid()));

drop policy if exists "team_members_insert_owner_or_self" on public.team_members;
create policy "team_members_insert_owner_or_self" on public.team_members
  for insert with check (
    auth.uid() = user_id or public.is_team_owner(team_id, auth.uid())
  );

drop policy if exists "team_members_delete_owner_or_self" on public.team_members;
create policy "team_members_delete_owner_or_self" on public.team_members
  for delete using (
    auth.uid() = user_id or public.is_team_owner(team_id, auth.uid())
  );

drop policy if exists "teams_select_member" on public.teams;
create policy "teams_select_member" on public.teams
  for select using (public.is_team_member(teams.id, auth.uid()));

drop policy if exists "team_invites_select_owner" on public.team_invites;
create policy "team_invites_select_owner" on public.team_invites
  for select using (public.is_team_owner(team_invites.team_id, auth.uid()));

drop policy if exists "team_invites_insert_owner" on public.team_invites;
create policy "team_invites_insert_owner" on public.team_invites
  for insert with check (public.is_team_owner(team_invites.team_id, auth.uid()));

drop policy if exists "team_invites_delete_owner" on public.team_invites;
create policy "team_invites_delete_owner" on public.team_invites
  for delete using (public.is_team_owner(team_invites.team_id, auth.uid()));
