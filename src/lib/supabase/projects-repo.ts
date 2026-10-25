"use server";

import { createClient } from "./server";
import type { CloudResult } from "./prompts-repo";

export interface CloudProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

type ProjectRow = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

function rowToProject(row: ProjectRow): CloudProject {
  return { id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at };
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

export async function listCloudProjects(): Promise<CloudResult<CloudProject[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: (data as ProjectRow[]).map(rowToProject), error: null };
}

export async function createCloudProject(name: string): Promise<CloudResult<CloudProject>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: user.id, name })
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToProject(data as ProjectRow), error: null };
}

export async function renameCloudProject(id: string, name: string): Promise<CloudResult<CloudProject>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("projects")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToProject(data as ProjectRow), error: null };
}

export async function deleteCloudProject(id: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  // Prompts referencing this project are ungrouped automatically — their
  // project_id column has ON DELETE SET NULL (see migration 0003_projects.sql).
  const { error } = await supabase.from("projects").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}
