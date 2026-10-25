import { readLocal, writeLocal } from "./local-store";

const KEY = "signalprompt:v1:projects";

export interface LocalProject {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export function listLocalProjects(): LocalProject[] {
  return readLocal<LocalProject[]>(KEY, []).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function createLocalProject(name: string): LocalProject {
  const now = new Date().toISOString();
  const project: LocalProject = { id: crypto.randomUUID(), name, createdAt: now, updatedAt: now };
  const all = readLocal<LocalProject[]>(KEY, []);
  all.push(project);
  writeLocal(KEY, all);
  return project;
}

export function renameLocalProject(id: string, name: string): LocalProject[] {
  const all = readLocal<LocalProject[]>(KEY, []);
  const index = all.findIndex((p) => p.id === id);
  if (index >= 0) {
    all[index] = { ...all[index], name, updatedAt: new Date().toISOString() };
    writeLocal(KEY, all);
  }
  return all;
}

export function deleteLocalProject(id: string): LocalProject[] {
  const all = readLocal<LocalProject[]>(KEY, []).filter((p) => p.id !== id);
  writeLocal(KEY, all);
  return all;
}
