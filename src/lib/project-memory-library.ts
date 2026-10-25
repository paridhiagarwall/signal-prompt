/**
 * Recurring facts remembered per project — single call site mirroring
 * projects-library.ts's cloud/local split.
 */
import type { User } from "@supabase/supabase-js";
import * as local from "@/lib/storage/project-memory";
import {
  createCloudProjectMemory,
  deleteCloudProjectMemory,
  listCloudProjectMemory,
} from "@/lib/supabase/project-memory-repo";

export interface MemoryFact {
  id: string;
  content: string;
  createdAt: string;
}

export type MemoryLibraryResult<T> = { data: T; error: string | null };

export async function listProjectMemory(
  user: User | null,
  projectId: string
): Promise<MemoryLibraryResult<MemoryFact[]>> {
  if (user) {
    const { data, error } = await listCloudProjectMemory(projectId);
    return { data: data ?? [], error };
  }
  return { data: local.listLocalProjectMemory(projectId), error: null };
}

export async function addProjectMemory(
  user: User | null,
  projectId: string,
  content: string
): Promise<MemoryLibraryResult<MemoryFact | null>> {
  const trimmed = content.trim();
  if (!trimmed) return { data: null, error: "Can't remember an empty fact." };

  if (user) {
    const { data, error } = await createCloudProjectMemory(projectId, trimmed);
    return { data, error };
  }
  return { data: local.createLocalProjectMemory(projectId, trimmed), error: null };
}

export async function removeProjectMemory(user: User | null, id: string): Promise<MemoryLibraryResult<null>> {
  if (user) {
    const { error } = await deleteCloudProjectMemory(id);
    return { data: null, error };
  }
  local.deleteLocalProjectMemory(id);
  return { data: null, error: null };
}
