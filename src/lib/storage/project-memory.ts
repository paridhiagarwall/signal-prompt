import { readLocal, writeLocal } from "./local-store";

const KEY = "signalprompt:v1:project-memory";

export interface LocalMemoryFact {
  id: string;
  projectId: string;
  content: string;
  createdAt: string;
}

export function listLocalProjectMemory(projectId: string): LocalMemoryFact[] {
  return readLocal<LocalMemoryFact[]>(KEY, [])
    .filter((f) => f.projectId === projectId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function createLocalProjectMemory(projectId: string, content: string): LocalMemoryFact {
  const fact: LocalMemoryFact = {
    id: crypto.randomUUID(),
    projectId,
    content,
    createdAt: new Date().toISOString(),
  };
  const all = readLocal<LocalMemoryFact[]>(KEY, []);
  all.push(fact);
  writeLocal(KEY, all);
  return fact;
}

export function deleteLocalProjectMemory(id: string): void {
  const all = readLocal<LocalMemoryFact[]>(KEY, []).filter((f) => f.id !== id);
  writeLocal(KEY, all);
}

/** Called when a project is deleted locally — project_memory has no FK
 * locally, so this has to be done by hand (mirrors ON DELETE CASCADE). */
export function deleteLocalProjectMemoryForProject(projectId: string): void {
  const all = readLocal<LocalMemoryFact[]>(KEY, []).filter((f) => f.projectId !== projectId);
  writeLocal(KEY, all);
}
