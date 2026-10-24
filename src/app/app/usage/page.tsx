"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { listSavedPrompts } from "@/lib/storage/prompts";
import { PROMPT_CATEGORY_LABELS, type PromptCategory } from "@/lib/prompt-engine";

export default function UsagePage() {
  const [counts, setCounts] = useState<{ total: number; byCategory: Partial<Record<PromptCategory, number>> }>({
    total: 0,
    byCategory: {},
  });

  useEffect(() => {
    const prompts = listSavedPrompts();
    const byCategory: Partial<Record<PromptCategory, number>> = {};
    for (const p of prompts) {
      byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
    }
    // localStorage only exists client-side; this syncs React state with that external store on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCounts({ total: prompts.length, byCategory });
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-xl font-semibold text-foreground">Usage</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        A local summary of prompts saved in this browser. There is no account-level or
        billing usage tracked yet — that requires a configured backend.
      </p>

      <div className="mt-6 rounded-xl border border-border bg-card p-6">
        <p className="text-sm text-muted-foreground">Saved prompts</p>
        <p className="mt-1 text-3xl font-bold text-foreground">{counts.total}</p>
      </div>

      {counts.total > 0 && (
        <div className="mt-4 rounded-xl border border-border bg-card p-6">
          <p className="text-sm font-medium text-foreground">By category</p>
          <ul className="mt-3 space-y-2">
            {Object.entries(counts.byCategory).map(([category, count]) => (
              <li key={category} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {PROMPT_CATEGORY_LABELS[category as PromptCategory]}
                </span>
                <span className="font-medium text-foreground">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-stone/50 px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Generation in demo mode happens entirely in your browser — it does not count
        against any provider quota.
      </div>
    </div>
  );
}
