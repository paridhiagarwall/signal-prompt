/**
 * Single entry point the UI calls to list/create/rename/delete projects —
 * mirrors prompt-library.ts's cloud/local split. Deleting a project ungroups
 * its prompts (never deletes them), in both storage backends.
 */
import type { User } from "@supabase/supabase-js";
import * as local from "@/lib/storage/projects";
import { ungroupPromptsInProject } from "@/lib/storage/prompts";
import { deleteLocalProjectMemoryForProject } from "@/lib/storage/project-memory";
import {
  createCloudProject,
  deleteCloudProject,
  listCloudProjects,
  renameCloudProject,
  type CloudProject,
} from "@/lib/supabase/projects-repo";

export interface Project {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export type ProjectLibraryResult<T> = { data: T; error: string | null };

function fromCloud(p: CloudProject): Project {
  return p;
}

export async function listProjects(user: User | null): Promise<ProjectLibraryResult<Project[]>> {
  if (user) {
    const { data, error } = await listCloudProjects();
    return { data: (data ?? []).map(fromCloud), error };
  }
  return { data: local.listLocalProjects(), error: null };
}

export async function createProject(user: User | null, name: string): Promise<ProjectLibraryResult<Project | null>> {
  const trimmed = name.trim();
  if (!trimmed) return { data: null, error: "Project name can't be empty." };

  if (user) {
    const { data, error } = await createCloudProject(trimmed);
    return { data, error };
  }
  return { data: local.createLocalProject(trimmed), error: null };
}

export async function renameProject(
  user: User | null,
  id: string,
  name: string
): Promise<ProjectLibraryResult<Project[]>> {
  const trimmed = name.trim();
  if (!trimmed) return { data: [], error: "Project name can't be empty." };

  if (user) {
    const { error } = await renameCloudProject(id, trimmed);
    if (error) return { data: [], error };
    const { data } = await listCloudProjects();
    return { data: (data ?? []).map(fromCloud), error: null };
  }
  return { data: local.renameLocalProject(id, trimmed), error: null };
}

export async function deleteProject(user: User | null, id: string): Promise<ProjectLibraryResult<Project[]>> {
  if (user) {
    const { error } = await deleteCloudProject(id);
    if (error) return { data: [], error };
    const { data } = await listCloudProjects();
    return { data: (data ?? []).map(fromCloud), error: null };
  }
  ungroupPromptsInProject(id);
  deleteLocalProjectMemoryForProject(id);
  return { data: local.deleteLocalProject(id), error: null };
}
