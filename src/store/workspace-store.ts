"use client";

import { create } from "zustand";
import {
  DEFAULT_PROMPT_CONFIG,
  type GeneratedPrompt,
  type InputSource,
  type InputSourceType,
  type PromptConfig,
} from "@/lib/prompt-engine";
import type { PromptTemplate } from "@/lib/templates";
import { getSettings } from "@/lib/storage/settings";
import { generatePrompt, type GenerationNotice } from "@/lib/generation";

function defaultConfigFromSettings(): PromptConfig {
  const settings = getSettings();
  return {
    ...DEFAULT_PROMPT_CONFIG,
    targetModel: settings.defaultTargetModel,
    category: settings.defaultCategory,
    detail: settings.defaultDetail,
  };
}

const PROJECT_MEMORY_SOURCE_ID = "project-memory";

interface WorkspaceState {
  objective: string;
  sources: InputSource[];
  config: PromptConfig;
  result: GeneratedPrompt | null;
  isGenerating: boolean;
  lastNotice: GenerationNotice | null;
  selectedProjectId: string | null;
  setObjective: (text: string) => void;
  addSource: (type: InputSourceType, label: string, content: string, file?: { name: string; size: number }) => void;
  removeSource: (id: string) => void;
  updateConfig: (patch: Partial<PromptConfig>) => void;
  loadTemplate: (template: PromptTemplate) => void;
  generate: () => Promise<void>;
  clearNotice: () => void;
  updateResultMarkdown: (markdown: string) => void;
  loadSavedResult: (prompt: GeneratedPrompt) => void;
  reset: () => void;
  setSelectedProjectId: (id: string | null) => void;
  /** Keeps a single auto-managed "Project memory" source in sync with the
   * selected project's remembered facts — called whenever the project
   * changes or a fact is added/removed, never duplicated or hand-edited. */
  setProjectMemorySource: (content: string | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  objective: "",
  sources: [],
  config: DEFAULT_PROMPT_CONFIG,
  result: null,
  isGenerating: false,
  lastNotice: null,
  selectedProjectId: null,

  setObjective: (text) => set({ objective: text }),

  addSource: (type, label, content, file) =>
    set((state) => ({
      sources: [
        ...state.sources,
        {
          id: crypto.randomUUID(),
          type,
          label,
          content,
          fileName: file?.name,
          fileSize: file?.size,
          createdAt: new Date().toISOString(),
        },
      ],
    })),

  removeSource: (id) =>
    set((state) => ({ sources: state.sources.filter((s) => s.id !== id) })),

  updateConfig: (patch) => set((state) => ({ config: { ...state.config, ...patch } })),

  loadTemplate: (template) =>
    set({
      objective: template.seedObjective,
      config: {
        ...defaultConfigFromSettings(),
        category: template.category,
        detail: template.detail,
      },
      sources: [
        {
          id: crypto.randomUUID(),
          type: "text",
          label: "Template notes",
          content: template.seedNotes,
          createdAt: new Date().toISOString(),
        },
      ],
      result: null,
    }),

  generate: async () => {
    set({ isGenerating: true, lastNotice: null });
    const { objective, sources, config, selectedProjectId } = get();
    try {
      // Tries the configured AI provider first (server-side, see lib/generation.ts);
      // falls back to the deterministic demo engine if unconfigured or it fails.
      const { result, notice } = await generatePrompt({ objective, sources, config });
      set({
        result: { ...result, projectId: selectedProjectId },
        isGenerating: false,
        lastNotice: notice,
      });
    } catch {
      // A network failure (e.g. the connection drops mid-request) rejects the
      // Server Action call itself, before generatePrompt() ever gets to its own
      // try/catch around provider errors. Without this, isGenerating would
      // stay true forever — the button stuck disabled, no way to retry short
      // of a page reload.
      set({
        isGenerating: false,
        lastNotice: { type: "error", message: "Couldn't reach the server. Check your connection and try again." },
      });
    }
  },

  clearNotice: () => set({ lastNotice: null }),

  updateResultMarkdown: (markdown) =>
    set((state) => (state.result ? { result: { ...state.result, markdown } } : state)),

  loadSavedResult: (prompt) =>
    set({
      objective: prompt.title,
      sources: [],
      config: {
        ...DEFAULT_PROMPT_CONFIG,
        targetModel: prompt.targetModel,
        category: prompt.category,
        detail: prompt.detail,
      },
      result: prompt,
      selectedProjectId: prompt.projectId ?? null,
    }),

  reset: () =>
    set({
      objective: "",
      sources: [],
      config: defaultConfigFromSettings(),
      result: null,
    }),

  setSelectedProjectId: (id) => set({ selectedProjectId: id }),

  setProjectMemorySource: (content) =>
    set((state) => {
      const withoutMemory = state.sources.filter((s) => s.id !== PROJECT_MEMORY_SOURCE_ID);
      if (!content) return { sources: withoutMemory };
      return {
        sources: [
          ...withoutMemory,
          {
            id: PROJECT_MEMORY_SOURCE_ID,
            type: "text",
            label: "Project memory",
            content,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    }),
}));
