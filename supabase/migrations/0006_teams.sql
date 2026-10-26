-- SignalPrompt: teams (owner + member), with link-based invites.
-- Run this once in Supabase Studio → SQL Editor (or via `supabase db push` once linked).
--
-- Scope for this migration: team/membership management only. It does not yet
-- change who can see a project or prompt — that's a separate migration that
-- adds `team_id` to `projects` and widens its RLS once teams exist to share
-- things with.

create table if not exists public.teams (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  owner_id   uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id    uuid not null references public.teams(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

-- A link the owner shares out-of-band (this app sends no email itself).
-- Token is a second, unguessable identifier separate from the row's own id,
-- so the accept page only has to pass one opaque value around.
create table if not exists public.team_invites (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  email       text not null,
  token       uuid not null default gen_random_uuid() unique,
  invited_by  uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  accepted_at timestamptz
);

create index if not exists team_members_user_id_idx on public.team_members (user_id);
create index if not exists team_invites_team_id_idx on public.team_invites (team_id);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;

create policy "teams_select_member" on public.teams
  for select using (
    exists (select 1 from public.team_members tm where tm.team_id = teams.id and tm.user_id = auth.uid())
  );
create policy "teams_insert_self_as_owner" on public.teams
  for insert with check (auth.uid() = owner_id);
create policy "teams_update_owner" on public.teams
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "teams_delete_owner" on public.teams
  for delete using (auth.uid() = owner_id);

create policy "team_members_select_fellow_member" on public.team_members
  for select using (
    exists (select 1 from public.team_members tm where tm.team_id = team_members.team_id and tm.user_id = auth.uid())
  );
create policy "team_members_insert_owner_or_self" on public.team_members
  for insert with check (
    auth.uid() = user_id
    or exists (
      select 1 from public.team_members tm
      where tm.team_id = team_members.team_id and tm.user_id = auth.uid() and tm.role = 'owner'
    )
  );
create policy "team_members_delete_owner_or_self" on public.team_members
  for delete using (
    auth.uid() = user_id
    or exists (
      select 1 from public.team_members tm
      where tm.team_id = team_members.team_id and tm.user_id = auth.uid() and tm.role = 'owner'
    )
  );

-- No general select/accept policy on team_invites — a not-yet-member must be
-- able to look up an invite by its token without being a team member or even
-- signed in, which row-level security (scoped to auth.uid()) can't express.
-- get_team_invite()/accept_team_invite() below handle that instead, each
-- narrowly SECURITY DEFINER and only ever keyed by the token the caller
-- already has, never a service-role key or a blanket table grant.
create policy "team_invites_select_owner" on public.team_invites
  for select using (
    exists (
      select 1 from public.team_members tm
      where tm.team_id = team_invites.team_id and tm.user_id = auth.uid() and tm.role = 'owner'
    )
  );
create policy "team_invites_insert_owner" on public.team_invites
  for insert with check (
    exists (
      select 1 from public.team_members tm
      where tm.team_id = team_invites.team_id and tm.user_id = auth.uid() and tm.role = 'owner'
    )
  );
create policy "team_invites_delete_owner" on public.team_invites
  for delete using (
    exists (
      select 1 from public.team_members tm
      where tm.team_id = team_invites.team_id and tm.user_id = auth.uid() and tm.role = 'owner'
    )
  );

-- Creating a team and its owner membership row is two inserts from the
-- client's own session (not SECURITY DEFINER) — both allowed directly by the
-- policies above, so no function is needed for that path.

create or replace function public.get_team_invite(p_token uuid)
returns table(team_name text, email text, already_member boolean, valid boolean)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select
      t.name,
      ti.email,
      exists(
        select 1 from public.team_members tm
        where tm.team_id = ti.team_id and tm.user_id = auth.uid()
      ),
      true
    from public.team_invites ti
    join public.teams t on t.id = ti.team_id
    where ti.token = p_token and ti.accepted_at is null;
end;
$$;

grant execute on function public.get_team_invite(uuid) to authenticated, anon;

create or replace function public.accept_team_invite(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_team_id uuid;
begin
  select team_id into v_team_id
    from public.team_invites
    where token = p_token and accepted_at is null;

  if v_team_id is null then
    raise exception 'This invite is invalid or has already been used.';
  end if;

  insert into public.team_members (team_id, user_id, role)
    values (v_team_id, auth.uid(), 'member')
    on conflict (team_id, user_id) do nothing;

  update public.team_invites set accepted_at = now() where token = p_token;

  return v_team_id;
end;
$$;

grant execute on function public.accept_team_invite(uuid) to authenticated;

-- team_members has no email column (it only stores auth.users(id)), and
-- auth.users itself isn't exposed to PostgREST — this is the one place the
-- UI needs an email next to a member row, so it reads auth.users through a
-- narrow SECURITY DEFINER function instead, gated to callers who are
-- themselves already a member of the team being looked up.
create or replace function public.get_team_members(p_team_id uuid)
returns table(member_user_id uuid, email text, role text, joined_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.team_members tm
    where tm.team_id = p_team_id and tm.user_id = auth.uid()
  ) then
    return;
  end if;

  return query
    select tm.user_id, u.email::text, tm.role, tm.created_at
    from public.team_members tm
    join auth.users u on u.id = tm.user_id
    where tm.team_id = p_team_id
    order by tm.created_at asc;
end;
$$;

grant execute on function public.get_team_members(uuid) to authenticated;
