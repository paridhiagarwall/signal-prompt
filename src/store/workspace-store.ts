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

interface WorkspaceState {
  objective: string;
  sources: InputSource[];
  config: PromptConfig;
  result: GeneratedPrompt | null;
  isGenerating: boolean;
  lastNotice: GenerationNotice | null;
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
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  objective: "",
  sources: [],
  config: DEFAULT_PROMPT_CONFIG,
  result: null,
  isGenerating: false,
  lastNotice: null,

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
    const { objective, sources, config } = get();
    // Tries the configured AI provider first (server-side, see lib/generation.ts);
    // falls back to the deterministic demo engine if unconfigured or it fails.
    const { result, notice } = await generatePrompt({ objective, sources, config });
    set({ result, isGenerating: false, lastNotice: notice });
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
    }),

  reset: () =>
    set({
      objective: "",
      sources: [],
      config: defaultConfigFromSettings(),
      result: null,
    }),
}));
