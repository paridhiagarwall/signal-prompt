"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { listPrompts } from "@/lib/prompt-library";
import { useAuth } from "@/components/auth/auth-provider";
import { PROMPT_CATEGORY_LABELS, type PromptCategory } from "@/lib/prompt-engine";

export default function UsagePage() {
  const { user, loading: authLoading } = useAuth();
  const [counts, setCounts] = useState<{ total: number; byCategory: Partial<Record<PromptCategory, number>> }>({
    total: 0,
    byCategory: {},
  });

  useEffect(() => {
    if (authLoading) return;
    listPrompts(user).then(({ data: prompts }) => {
      const byCategory: Partial<Record<PromptCategory, number>> = {};
      for (const p of prompts) {
        byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
      }
      setCounts({ total: prompts.length, byCategory });
    });
  }, [user, authLoading]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-xl font-semibold text-foreground">Usage</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        A summary of prompts saved to your account. Billing usage isn&apos;t tracked yet.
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
        Generation in demo mode happens entirely in your browser, so it never counts
        against a provider quota.
      </div>
    </div>
  );
}
