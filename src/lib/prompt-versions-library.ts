/**
 * Read-only history for a saved prompt's past versions — cloud reads from
 * prompt_versions (written by a DB trigger, see migration 0001_init.sql);
 * local mirrors it by hand in storage/prompt-versions.ts since localStorage
 * has no triggers. Both are append-only and never written to from here.
 */
import type { User } from "@supabase/supabase-js";
import { listLocalPromptVersions } from "@/lib/storage/prompt-versions";
import { listCloudPromptVersions } from "@/lib/supabase/prompts-repo";

export interface PromptVersion {
  version: number;
  markdown: string;
  createdAt: string;
}

export async function listPromptVersions(
  user: User | null,
  promptId: string
): Promise<{ data: PromptVersion[]; error: string | null }> {
  if (user) {
    const { data, error } = await listCloudPromptVersions(promptId);
    return { data: data ?? [], error };
  }
  return { data: listLocalPromptVersions(promptId), error: null };
}
