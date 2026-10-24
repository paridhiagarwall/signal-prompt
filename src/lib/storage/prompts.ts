import type { GeneratedPrompt } from "@/lib/prompt-engine";
import { readLocal, writeLocal } from "./local-store";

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
  if (index >= 0) {
    all[index] = { ...prompt, updatedAt: new Date().toISOString(), version: all[index].version + 1 };
  } else {
    all.push(prompt);
  }
  writeLocal(KEY, all);
  return all;
}

export function deleteSavedPrompt(id: string): GeneratedPrompt[] {
  const all = readLocal<GeneratedPrompt[]>(KEY, []).filter((p) => p.id !== id);
  writeLocal(KEY, all);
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
