/**
 * Pure aggregation helpers for the Analytics dashboard (src/app/app/usage/page.tsx).
 * Kept separate from the page so the bucketing/grouping math is unit-testable
 * without rendering React or faking a Supabase session.
 */
import { PROMPT_CATEGORY_LABELS, type GeneratedPrompt, type PromptCategory } from "@/lib/prompt-engine";
import { PROVIDER_LABELS, providerIdOf } from "@/lib/prompt-engine/providers";

export interface CountRow {
  label: string;
  count: number;
}

export interface DayBucket {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  count: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Counts rendered sorted highest-first, so the UI never has to re-sort. */
function countRows(labels: string[]): CountRow[] {
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

export function countByCategory(prompts: GeneratedPrompt[]): CountRow[] {
  return countRows(
    prompts.map((p) => PROMPT_CATEGORY_LABELS[p.category as PromptCategory] ?? p.category)
  );
}

export function countByProvider(prompts: GeneratedPrompt[]): CountRow[] {
  return countRows(
    prompts.map((p) => {
      const id = providerIdOf(p.targetModel);
      return id ? PROVIDER_LABELS[id] : "Other";
    })
  );
}

/** Buckets prompts into the trailing `days` local calendar days ending today, oldest first. */
export function bucketByDay(prompts: GeneratedPrompt[], days: number, now: Date = new Date()): DayBucket[] {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const buckets = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    buckets.set(localDateKey(new Date(end.getTime() - i * DAY_MS)), 0);
  }
  for (const p of prompts) {
    const key = localDateKey(new Date(p.createdAt));
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  return [...buckets.entries()].map(([date, count]) => ({ date, count }));
}

export function promptsSince(prompts: GeneratedPrompt[], sinceMs: number, now: number = Date.now()): number {
  return prompts.filter((p) => now - new Date(p.createdAt).getTime() <= sinceMs).length;
}
