"use server";

import { createClient } from "./server";
import type { CloudResult } from "./prompts-repo";

export interface Team {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  /** The caller's own role on this team. */
  role: "owner" | "member";
}

export interface TeamMember {
  userId: string;
  email: string;
  role: "owner" | "member";
  joinedAt: string;
}

export interface TeamInvite {
  id: string;
  email: string;
  token: string;
  createdAt: string;
}

export interface InvitePreview {
  teamName: string;
  email: string;
  alreadyMember: boolean;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, authError: "Not signed in." };
  return { supabase, user, authError: null };
}

export async function listMyTeams(): Promise<CloudResult<Team[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("team_members")
    .select("role, teams(id, name, owner_id, created_at)")
    .eq("user_id", user.id);

  if (error) return { data: null, error: error.message };

  const teams = (data ?? [])
    .map((row) => {
      const team = row.teams as unknown as { id: string; name: string; owner_id: string; created_at: string } | null;
      if (!team) return null;
      return { id: team.id, name: team.name, ownerId: team.owner_id, createdAt: team.created_at, role: row.role };
    })
    .filter((t): t is Team => t !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  return { data: teams, error: null };
}

export async function getMyTeam(teamId: string): Promise<CloudResult<Team>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("team_members")
    .select("role, teams(id, name, owner_id, created_at)")
    .eq("team_id", teamId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  const team = data?.teams as unknown as { id: string; name: string; owner_id: string; created_at: string } | null;
  if (!data || !team) return { data: null, error: "Team not found, or you're not a member." };

  return {
    data: { id: team.id, name: team.name, ownerId: team.owner_id, createdAt: team.created_at, role: data.role },
    error: null,
  };
}

export async function createTeam(name: string): Promise<CloudResult<Team>> {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { data: null, error: "Team name can't be empty." };

  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  // No chained .select() on this insert deliberately — that would make
  // Supabase re-select the new row under teams' own SELECT policy
  // (is_team_member) to return it, and the owner's team_members row (below)
  // doesn't exist yet at that point, so the row wouldn't be visible even
  // though the INSERT's own WITH CHECK just allowed it. Generating the id
  // client-side sidesteps needing that row back at all.
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  const { error: teamError } = await supabase
    .from("teams")
    .insert({ id, name: trimmed, owner_id: user.id, created_at: createdAt });
  if (teamError) return { data: null, error: teamError.message };

  const { error: memberError } = await supabase
    .from("team_members")
    .insert({ team_id: id, user_id: user.id, role: "owner" });
  if (memberError) {
    // Roll back the orphaned team rather than leave a team with no members.
    await supabase.from("teams").delete().eq("id", id);
    return { data: null, error: memberError.message };
  }

  return {
    data: { id, name: trimmed, ownerId: user.id, createdAt, role: "owner" },
    error: null,
  };
}

export async function renameTeam(teamId: string, name: string): Promise<CloudResult<true>> {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { data: null, error: "Team name can't be empty." };

  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase.from("teams").update({ name: trimmed }).eq("id", teamId);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function deleteTeam(teamId: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase.from("teams").delete().eq("id", teamId);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function listTeamMembers(teamId: string): Promise<CloudResult<TeamMember[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase.rpc("get_team_members", { p_team_id: teamId });
  if (error) return { data: null, error: error.message };

  const members = (data ?? []).map((row) => ({
    userId: row.member_user_id,
    email: row.email,
    role: row.role,
    joinedAt: row.joined_at,
  }));
  return { data: members, error: null };
}

export async function removeTeamMember(teamId: string, userId: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", teamId)
    .eq("user_id", userId)
    .neq("role", "owner");
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function leaveTeam(teamId: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", teamId)
    .eq("user_id", user.id)
    .neq("role", "owner");
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function createInvite(teamId: string, email: string): Promise<CloudResult<TeamInvite>> {
  const trimmed = email.trim();
  if (trimmed.length === 0) return { data: null, error: "Enter an email address." };

  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("team_invites")
    .insert({ team_id: teamId, email: trimmed, invited_by: user.id })
    .select("*")
    .single();
  if (error) return { data: null, error: error.message };

  return { data: { id: data.id, email: data.email, token: data.token, createdAt: data.created_at }, error: null };
}

export async function listPendingInvites(teamId: string): Promise<CloudResult<TeamInvite[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("team_invites")
    .select("*")
    .eq("team_id", teamId)
    .is("accepted_at", null)
    .order("created_at", { ascending: false });
  if (error) return { data: null, error: error.message };

  const invites = data.map((row) => ({ id: row.id, email: row.email, token: row.token, createdAt: row.created_at }));
  return { data: invites, error: null };
}

export async function revokeInvite(inviteId: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase.from("team_invites").delete().eq("id", inviteId);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function getInvitePreview(token: string): Promise<CloudResult<InvitePreview>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_team_invite", { p_token: token });
  if (error) return { data: null, error: error.message };

  const row = data?.[0];
  if (!row || !row.valid) return { data: null, error: "This invite link is invalid or has already been used." };

  return { data: { teamName: row.team_name, email: row.email, alreadyMember: row.already_member }, error: null };
}

export async function acceptInvite(token: string): Promise<CloudResult<string>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase.rpc("accept_team_invite", { p_token: token });
  if (error) return { data: null, error: error.message };
  return { data, error: null };
}
