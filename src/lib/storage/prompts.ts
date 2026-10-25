import type { GeneratedPrompt } from "@/lib/prompt-engine";
import { readLocal, writeLocal } from "./local-store";
import { deleteLocalPromptVersions, snapshotLocalVersion } from "./prompt-versions";

const KEY = "signalprompt:v1:saved-prompts";

export function listSavedPrompts(): GeneratedPrompt[] {
  return readLocal<GeneratedPrompt[]>(KEY, []).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getSavedPrompt(id: string): GeneratedPrompt | undefined {
  return listSavedPrompts().find((p) => p.id === id);
}

export function upsertSavedPrompt(prompt: GeneratedPrompt): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []);
  const index = all.findIndex((p) => p.id === prompt.id);
  let saved: GeneratedPrompt;
  if (index >= 0) {
    saved = { ...prompt, updatedAt: new Date().toISOString(), version: all[index].version + 1 };
    all[index] = saved;
  } else {
    saved = prompt;
    all.push(saved);
  }
  writeLocal(KEY, all);
  snapshotLocalVersion(saved.id, saved.version, saved.markdown);
  return all;
}

export function deleteSavedPrompt(id: string): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []).filter((p) => p.id !== id);
  writeLocal(KEY, all);
  deleteLocalPromptVersions(id);
  return all;
}

export function duplicateSavedPrompt(id: string): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []);
  const source = all.find((p) => p.id === id);
  if (!source) return all;
  const now = new Date().toISOString();
  const copy: GeneratedPrompt = {
    ...source,
    id: crypto.randomUUID(),
    title: `${source.title} (copy)`,
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
  all.push(copy);
  writeLocal(KEY, all);
  return all;
}

export function renameSavedPrompt(id: string, title: string): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []);
  const index = all.findIndex((p) => p.id === id);
  if (index >= 0) {
    all[index] = { ...all[index], title, updatedAt: new Date().toISOString() };
    writeLocal(KEY, all);
  }
  return all;
}

export function movePromptToProject(id: string, projectId: string | null): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []);
  const index = all.findIndex((p) => p.id === id);
  if (index >= 0) {
    all[index] = { ...all[index], projectId, updatedAt: new Date().toISOString() };
    writeLocal(KEY, all);
  }
  return all;
}

/** Called when a project is deleted locally — matches the cloud schema's
 * ON DELETE SET NULL for prompts.project_id (no FK to enforce this locally). */
export function ungroupPromptsInProject(projectId: string): void {
  const all = readLocal<GeneratedPrompt[]>(KEY, []);
  const next = all.map((p) => (p.projectId === projectId ? { ...p, projectId: null } : p));
  writeLocal(KEY, next);
}
