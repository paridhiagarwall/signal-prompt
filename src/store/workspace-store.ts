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
import { generatePrompt, type BlockedState, type GenerationNotice } from "@/lib/generation";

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

/**
 * Auto-save for unsaved New-prompt work — purely local (not synced to an
 * account), so a refresh or an accidental tab close doesn't lose it. One
 * draft at a time, overwritten on every change, cleared once the prompt is
 * actually saved (or the user explicitly starts a new one via `reset()`).
 *
 * Scoped by signed-in user id (AuthProvider calls hydrateForUser() once auth
 * resolves) — a shared browser with two different accounts must never show
 * one account's draft to the other. Until the owner is known, every read
 * returns nothing rather than guessing: a brief empty workspace on load
 * beats leaking the wrong account's notes.
 */
const DRAFT_STORAGE_PREFIX = "signalprompt:v1:draft:";
const DRAFT_SAVE_DEBOUNCE_MS = 600;

let draftOwnerId: string | null = null;
let draftOwnerResolved = false;

function draftStorageKey(): string {
  return `${DRAFT_STORAGE_PREFIX}${draftOwnerId ?? "anon"}`;
}

interface DraftSnapshot {
  objective: string;
  sources: InputSource[];
  config: PromptConfig;
  result: GeneratedPrompt | null;
  selectedProjectId: string | null;
}

function isEmptyDraft(d: DraftSnapshot): boolean {
  return !d.objective.trim() && d.sources.length === 0 && !d.result;
}

function loadDraft(): DraftSnapshot | null {
  if (typeof window === "undefined" || !draftOwnerResolved) return null;
  try {
    const raw = window.localStorage.getItem(draftStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftSnapshot>;
    if (typeof parsed !== "object" || parsed === null || typeof parsed.objective !== "string") return null;
    return {
      objective: parsed.objective,
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      config: parsed.config ?? defaultConfigFromSettings(),
      result: parsed.result ?? null,
      selectedProjectId: parsed.selectedProjectId ?? null,
    };
  } catch {
    return null;
  }
}

function clearDraftStorage() {
  if (typeof window === "undefined" || !draftOwnerResolved) return;
  try {
    window.localStorage.removeItem(draftStorageKey());
  } catch {
    // Storage unavailable (private mode, quota, etc.) — nothing to clean up.
  }
}

let draftSaveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleDraftSave(snapshot: DraftSnapshot) {
  if (typeof window === "undefined" || !draftOwnerResolved) return;
  if (draftSaveTimer) clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = undefined;
    if (isEmptyDraft(snapshot)) {
      clearDraftStorage();
      return;
    }
    try {
      window.localStorage.setItem(draftStorageKey(), JSON.stringify(snapshot));
    } catch {
      // Storage unavailable — the draft safety-net just doesn't apply this time.
    }
  }, DRAFT_SAVE_DEBOUNCE_MS);
}

let restorableDraftFlag = false;

/** Returns true exactly once per page load, iff a non-empty draft was
 * restored — lets the workspace page show a one-time "draft restored"
 * toast without re-firing on every later client-side visit to /app. */
export function consumeRestorableDraftFlag(): boolean {
  const had = restorableDraftFlag;
  restorableDraftFlag = false;
  return had;
}

export interface DraftPreview {
  objective: string;
  sourceCount: number;
  hasResult: boolean;
}

/** Reads the current draft straight from storage (not live store state), so
 * a page like My projects can show "you have a draft" without subscribing
 * to the whole workspace store. Returns null when there's no draft to show
 * (including: the signed-in user isn't known yet). */
export function peekDraft(): DraftPreview | null {
  const draft = loadDraft();
  if (!draft || isEmptyDraft(draft)) return null;
  return {
    objective: draft.objective,
    sourceCount: draft.sources.length,
    hasResult: draft.result !== null,
  };
}

interface WorkspaceState {
  objective: string;
  sources: InputSource[];
  config: PromptConfig;
  result: GeneratedPrompt | null;
  isGenerating: boolean;
  lastNotice: GenerationNotice | null;
  /** Set when the last generate() attempt hit the plan's limit — no result
   * was produced at all, real or demo. Cleared at the start of the next
   * attempt. The output panel shows this instead of a prompt. */
  blocked: BlockedState | null;
  selectedProjectId: string | null;
  /** True right after reopening an already-saved prompt (loadSavedResult) —
   * that content is safely in the library already, so the auto-save
   * subscriber skips it rather than overwriting the real unsaved draft (if
   * any) with a copy of something that isn't actually a draft. Flips back to
   * false the moment the user does anything that makes this genuinely new
   * unsaved work again (typing, adding a source, regenerating, editing the
   * output, or starting fresh). */
  loadedFromLibrary: boolean;
  /** Mirrors draftOwnerId once AuthProvider has resolved who's signed in (or
   * confirmed no one is) — see hydrateForUser(). */
  currentUserId: string | null;
  /** False until hydrateForUser() has run at least once. Consumers that need
   * to react to "the right draft is now loaded" (e.g. the one-time "draft
   * restored" toast) should gate on this rather than checking on mount,
   * since hydration depends on an async auth check that may not have
   * resolved yet at that point. */
  draftHydrated: boolean;
  /** Called by AuthProvider once per auth resolution (initial load, sign-in,
   * sign-out). Loads that user's own draft — not whatever anonymous or
   * previous-account draft happened to be in memory — and no-ops if the user
   * hasn't actually changed. */
  hydrateForUser: (userId: string | null) => void;
  setObjective: (text: string) => void;
  addSource: (type: InputSourceType, label: string, content: string, file?: { name: string; size: number }) => void;
  removeSource: (id: string) => void;
  updateConfig: (patch: Partial<PromptConfig>) => void;
  loadTemplate: (template: PromptTemplate) => void;
  generate: () => Promise<void>;
  clearNotice: () => void;
  /** Clears a stale `blocked` card left over from a previous generate()
   * attempt — called when the workspace page remounts with a freshly
   * fetched plan status, so a blocked card from before an upgrade doesn't
   * keep showing after the user navigates back from billing. The next
   * generate() call re-decides whether the (now current) plan still blocks. */
  clearBlocked: () => void;
  updateResultMarkdown: (markdown: string) => void;
  loadSavedResult: (prompt: GeneratedPrompt) => void;
  reset: () => void;
  /** Clears the local auto-save draft without resetting the live workspace —
   * called right after an explicit "Save prompt" succeeds, since the content
   * is now safely in the real prompt library and no longer needs the
   * unsaved-work safety net. */
  clearDraft: () => void;
  setSelectedProjectId: (id: string | null) => void;
  /** Keeps a single auto-managed "Project memory" source in sync with the
   * selected project's remembered facts — called whenever the project
   * changes or a fact is added/removed, never duplicated or hand-edited. */
  setProjectMemorySource: (content: string | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  // Empty until hydrateForUser() runs (AuthProvider calls it as soon as auth
  // resolves, app-wide) — the owner isn't known yet, so loadDraft() can't
  // safely read anything.
  objective: "",
  sources: [],
  config: DEFAULT_PROMPT_CONFIG,
  result: null,
  isGenerating: false,
  lastNotice: null,
  blocked: null,
  selectedProjectId: null,
  loadedFromLibrary: false,
  currentUserId: null,
  draftHydrated: false,

  hydrateForUser: (userId) => {
    if (draftOwnerResolved && draftOwnerId === userId) return;
    draftOwnerId = userId;
    draftOwnerResolved = true;

    const draft = loadDraft();
    restorableDraftFlag = draft !== null && !isEmptyDraft(draft);
    set({
      objective: draft?.objective ?? "",
      sources: draft?.sources ?? [],
      config: draft?.config ?? defaultConfigFromSettings(),
      result: draft?.result ?? null,
      selectedProjectId: draft?.selectedProjectId ?? null,
      loadedFromLibrary: false,
      currentUserId: userId,
      draftHydrated: true,
      blocked: null,
    });
  },

  setObjective: (text) => set({ objective: text, loadedFromLibrary: false }),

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
      loadedFromLibrary: false,
    })),

  removeSource: (id) =>
    set((state) => ({ sources: state.sources.filter((s) => s.id !== id), loadedFromLibrary: false })),

  updateConfig: (patch) =>
    set((state) => ({ config: { ...state.config, ...patch }, loadedFromLibrary: false })),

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
      loadedFromLibrary: false,
    }),

  generate: async () => {
    set({ isGenerating: true, lastNotice: null, blocked: null });
    const { objective, sources, config, selectedProjectId } = get();
    try {
      // Tries the configured AI provider first (server-side, see lib/generation.ts);
      // falls back to the deterministic demo engine if unconfigured or it fails.
      // Hitting the plan's limit is neither — nothing is generated at all.
      const outcome = await generatePrompt({ objective, sources, config });
      if (outcome.blocked) {
        set({ isGenerating: false, blocked: { reason: outcome.reason, message: outcome.message } });
        return;
      }
      set({
        result: { ...outcome.result, projectId: selectedProjectId },
        isGenerating: false,
        lastNotice: outcome.notice,
        loadedFromLibrary: false,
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

  clearBlocked: () => set({ blocked: null }),

  updateResultMarkdown: (markdown) =>
    set((state) =>
      state.result ? { result: { ...state.result, markdown }, loadedFromLibrary: false } : state
    ),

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
      // Already safely saved — not a draft until the user changes something.
      loadedFromLibrary: true,
      blocked: null,
    }),

  reset: () => {
    if (draftSaveTimer) {
      clearTimeout(draftSaveTimer);
      draftSaveTimer = undefined;
    }
    clearDraftStorage();
    set({
      objective: "",
      sources: [],
      config: defaultConfigFromSettings(),
      result: null,
      loadedFromLibrary: false,
      blocked: null,
    });
  },

  clearDraft: () => {
    if (draftSaveTimer) {
      clearTimeout(draftSaveTimer);
      draftSaveTimer = undefined;
    }
    clearDraftStorage();
  },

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

// Debounced auto-save: any change to the draft-relevant slice schedules a
// write, skipping fields (isGenerating, lastNotice) that don't belong in a
// restorable snapshot. Reference comparison is enough — every setter above
// replaces these fields wholesale rather than mutating in place. Skips
// entirely while loadedFromLibrary is true, so reopening an already-saved
// prompt never overwrites (or fabricates) a draft — see that field's doc
// comment on WorkspaceState.
useWorkspaceStore.subscribe((state, prev) => {
  if (state.loadedFromLibrary) return;
  if (
    state.objective === prev.objective &&
    state.sources === prev.sources &&
    state.config === prev.config &&
    state.result === prev.result &&
    state.selectedProjectId === prev.selectedProjectId
  ) {
    return;
  }
  scheduleDraftSave({
    objective: state.objective,
    sources: state.sources,
    config: state.config,
    result: state.result,
    selectedProjectId: state.selectedProjectId,
  });
});
