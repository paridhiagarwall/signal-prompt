/**
 * Single entry point the UI calls to save/list/delete/rename/duplicate prompts.
 * Signed-in users go to Supabase (cloud, cross-device). Everyone else — guests, or
 * any deployment without Supabase configured — stays on localStorage, unchanged
 * from the original demo-mode behavior. The UI never has to branch on this itself.
 */
import type { User } from "@supabase/supabase-js";
import type { GeneratedPrompt } from "@/lib/prompt-engine";
import * as local from "@/lib/storage/prompts";
import {
  deleteCloudPrompt,
  duplicateCloudPrompt,
  getCloudPrompt,
  listCloudPrompts,
  moveCloudPrompt,
  renameCloudPrompt,
  upsertCloudPrompt,
} from "@/lib/supabase/prompts-repo";

export type LibrarySource = "cloud" | "local";

export interface LibraryResult<T> {
  data: T;
  error: string | null;
  source: LibrarySource;
}

export async function listPrompts(user: User | null): Promise<LibraryResult<GeneratedPrompt[]>> {
  if (user) {
    const { data, error } = await listCloudPrompts();
    return { data: data ?? [], error, source: "cloud" };
  }
  return { data: local.listSavedPrompts(), error: null, source: "local" };
}

export async function getPrompt(user: User | null, id: string): Promise<LibraryResult<GeneratedPrompt | null>> {
  if (user) {
    const { data, error } = await getCloudPrompt(id);
    return { data, error, source: "cloud" };
  }
  return { data: local.getSavedPrompt(id) ?? null, error: null, source: "local" };
}

export async function savePrompt(
  user: User | null,
  prompt: GeneratedPrompt
): Promise<LibraryResult<GeneratedPrompt | null>> {
  if (user) {
    const { data, error } = await upsertCloudPrompt(prompt);
    return { data, error, source: "cloud" };
  }
  local.upsertSavedPrompt(prompt);
  return { data: prompt, error: null, source: "local" };
}

export async function deletePrompt(user: User | null, id: string): Promise<LibraryResult<GeneratedPrompt[]>> {
  if (user) {
    const { error } = await deleteCloudPrompt(id);
    if (error) return { data: [], error, source: "cloud" };
    const { data } = await listCloudPrompts();
    return { data: data ?? [], error: null, source: "cloud" };
  }
  return { data: local.deleteSavedPrompt(id), error: null, source: "local" };
}

export async function renamePrompt(
  user: User | null,
  id: string,
  title: string
): Promise<LibraryResult<GeneratedPrompt[]>> {
  if (user) {
    const { error } = await renameCloudPrompt(id, title);
    if (error) return { data: [], error, source: "cloud" };
    const { data } = await listCloudPrompts();
    return { data: data ?? [], error: null, source: "cloud" };
  }
  return { data: local.renameSavedPrompt(id, title), error: null, source: "local" };
}

export async function movePrompt(
  user: User | null,
  id: string,
  projectId: string | null
): Promise<LibraryResult<GeneratedPrompt[]>> {
  if (user) {
    const { error } = await moveCloudPrompt(id, projectId);
    if (error) return { data: [], error, source: "cloud" };
    const { data } = await listCloudPrompts();
    return { data: data ?? [], error: null, source: "cloud" };
  }
  return { data: local.movePromptToProject(id, projectId), error: null, source: "local" };
}

export async function duplicatePrompt(user: User | null, id: string): Promise<LibraryResult<GeneratedPrompt[]>> {
  if (user) {
    const { error } = await duplicateCloudPrompt(id);
    if (error) return { data: [], error, source: "cloud" };
    const { data } = await listCloudPrompts();
    return { data: data ?? [], error: null, source: "cloud" };
  }
  return { data: local.duplicateSavedPrompt(id), error: null, source: "local" };
}
