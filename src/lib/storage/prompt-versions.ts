import { readLocal, writeLocal } from "./local-store";

const KEY = "signalprompt:v1:prompt-versions";

export interface LocalPromptVersion {
  promptId: string;
  version: number;
  markdown: string;
  createdAt: string;
}

/** Mirrors the cloud schema's prompt_versions table (append-only, written
 * whenever a prompt's version number advances — see upsertSavedPrompt). */
export function snapshotLocalVersion(promptId: string, version: number, markdown: string): void {
  const all = readLocal<LocalPromptVersion[]>(KEY, []);
  if (all.some((v) => v.promptId === promptId && v.version === version)) return;
  all.push({ promptId, version, markdown, createdAt: new Date().toISOString() });
  writeLocal(KEY, all);
}

export function listLocalPromptVersions(promptId: string): LocalPromptVersion[] {
  return readLocal<LocalPromptVersion[]>(KEY, [])
    .filter((v) => v.promptId === promptId)
    .sort((a, b) => b.version - a.version);
}

export function deleteLocalPromptVersions(promptId: string): void {
  const all = readLocal<LocalPromptVersion[]>(KEY, []).filter((v) => v.promptId !== promptId);
  writeLocal(KEY, all);
}
