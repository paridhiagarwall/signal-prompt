"use client";

import { create } from "zustand";

/**
 * Desktop sidebar collapsed/expanded preference — "pin" is just this choice
 * persisting across visits, not a separate control. Starts expanded (`false`)
 * on every render, including the client's first one, so the server-rendered
 * HTML and the initial client render always match; `hydrate()` (called once,
 * client-only, after mount) then applies the real stored preference. Reading
 * localStorage during store creation instead would mismatch whenever the
 * stored value differs from the SSR default, which React flags as a
 * hydration error for a structural change like sidebar width.
 */
const SIDEBAR_STORAGE_KEY = "signalprompt:v1:sidebar-collapsed";

interface SidebarState {
  collapsed: boolean;
  hydrated: boolean;
  toggle: () => void;
  hydrate: () => void;
}

export const useSidebarStore = create<SidebarState>((set, get) => ({
  collapsed: false,
  hydrated: false,

  toggle: () => {
    const next = !get().collapsed;
    set({ collapsed: next });
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Storage unavailable — the preference just won't persist this time.
    }
  },

  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    try {
      const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      set({ collapsed: stored === "1", hydrated: true });
    } catch {
      set({ hydrated: true });
    }
  },
}));
