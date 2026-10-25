"use server";

import { createClient } from "./server";
import type { GeneratedPrompt, PromptSection } from "@/lib/prompt-engine";

export interface CloudResult<T> {
  data: T | null;
  error: string | null;
}

type PromptRow = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  target_model: string;
  detail: string;
  markdown: string;
  sections: unknown;
  source_refs: unknown;
  warnings: unknown;
  mode: string;
  version: number;
  project_id: string | null;
  created_at: string;
  updated_at: string;
};

function rowToPrompt(row: PromptRow): GeneratedPrompt {
  return {
    id: row.id,
    title: row.title,
    category: row.category as GeneratedPrompt["category"],
    targetModel: row.target_model as GeneratedPrompt["targetModel"],
    detail: row.detail as GeneratedPrompt["detail"],
    sections: (row.sections as PromptSection[]) ?? [],
    markdown: row.markdown,
    sourceRefs: (row.source_refs as string[]) ?? [],
    warnings: (row.warnings as string[]) ?? [],
    mode: row.mode as GeneratedPrompt["mode"],
    projectId: row.project_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    version: row.version,
  };
}

/**
 * Resolves the authenticated user server-side from the session cookie — this is
 * the actual authorization boundary. A client can never pass a user id to any of
 * these functions; every one of them derives it independently.
 */
async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { supabase, user: null, authError: "Not signed in." };
  }
  return { supabase, user, authError: null };
}

export async function listCloudPrompts(): Promise<CloudResult<GeneratedPrompt[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompts")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data: (data as PromptRow[]).map(rowToPrompt), error: null };
}

export async function getCloudPrompt(id: string): Promise<CloudResult<GeneratedPrompt>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompts")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!data) return { data: null, error: "Prompt not found." };
  return { data: rowToPrompt(data as PromptRow), error: null };
}

export async function upsertCloudPrompt(prompt: GeneratedPrompt): Promise<CloudResult<GeneratedPrompt>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompts")
    .upsert(
      {
        id: prompt.id,
        user_id: user.id,
        title: prompt.title,
        category: prompt.category,
        target_model: prompt.targetModel,
        detail: prompt.detail,
        markdown: prompt.markdown,
        sections: prompt.sections,
        source_refs: prompt.sourceRefs,
        warnings: prompt.warnings,
        mode: prompt.mode,
        project_id: prompt.projectId ?? null,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToPrompt(data as PromptRow), error: null };
}

export async function deleteCloudPrompt(id: string): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase.from("prompts").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}

export async function renameCloudPrompt(id: string, title: string): Promise<CloudResult<GeneratedPrompt>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompts")
    .update({ title })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToPrompt(data as PromptRow), error: null };
}

export interface CloudPromptVersion {
  version: number;
  markdown: string;
  createdAt: string;
}

/** Reads from prompt_versions — a read-only snapshot history written by the
 * prompts_snapshot_version trigger (see migration 0001_init.sql), never by
 * the app directly. */
export async function listCloudPromptVersions(promptId: string): Promise<CloudResult<CloudPromptVersion[]>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompt_versions")
    .select("version, markdown, created_at")
    .eq("prompt_id", promptId)
    .eq("user_id", user.id)
    .order("version", { ascending: false });

  if (error) return { data: null, error: error.message };
  return {
    data: (data as { version: number; markdown: string; created_at: string }[]).map((r) => ({
      version: r.version,
      markdown: r.markdown,
      createdAt: r.created_at,
    })),
    error: null,
  };
}

export async function moveCloudPrompt(id: string, projectId: string | null): Promise<CloudResult<GeneratedPrompt>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("prompts")
    .update({ project_id: projectId })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToPrompt(data as PromptRow), error: null };
}

export async function duplicateCloudPrompt(id: string): Promise<CloudResult<GeneratedPrompt>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data: source, error: fetchError } = await supabase
    .from("prompts")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();
  if (fetchError || !source) return { data: null, error: fetchError?.message ?? "Prompt not found." };

  const row = source as PromptRow;
  const { data, error } = await supabase
    .from("prompts")
    .insert({
      user_id: user.id,
      title: `${row.title} (copy)`,
      category: row.category,
      target_model: row.target_model,
      detail: row.detail,
      markdown: row.markdown,
      sections: row.sections,
      source_refs: row.source_refs,
      warnings: row.warnings,
      mode: row.mode,
      project_id: row.project_id,
    })
    .select("*")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: rowToPrompt(data as PromptRow), error: null };
}
