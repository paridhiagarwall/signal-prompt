"use server";

import { createClient } from "./server";
import type { CloudResult } from "./prompts-repo";

export interface CloudMemoryFact {
  id: string;
  content: string;
  createdAt: string;
}

type MemoryRow = {
  id: string;
  content: string;
  created_at: string;
};

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, authError: "Not signed in." };
  return { supabase, user, authError: null };
}

export async function listCloudProjectMemory(projectId: string): Promise<CloudResult<CloudMemoryFact[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("project_memory")
    .select("id, content, created_at")
    .eq("project_id", projectId)
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  if (error) return { data: null, error: error.message };
  return {
    data: (data as MemoryRow[]).map((r) => ({ id: r.id, content: r.content, createdAt: r.created_at })),
    error: null,
  };
}

export async function createCloudProjectMemory(
  projectId: string,
  content: string
): Promise<CloudResult<CloudMemoryFact>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("project_memory")
    .insert({ project_id: projectId, user_id: user.id, content })
    .select("id, content, created_at")
    .single();

  if (error) return { data: null, error: error.message };
  const row = data as MemoryRow;
  return { data: { id: row.id, content: row.content, createdAt: row.created_at }, error: null };
}

export async function deleteCloudProjectMemory(id: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase.from("project_memory").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}
