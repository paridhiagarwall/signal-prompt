"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Info, Loader2, Sparkles } from "lucide-react";
import { listPrompts } from "@/lib/prompt-library";
import { listProjects } from "@/lib/projects-library";
import { useAuth } from "@/components/auth/auth-provider";
import type { GeneratedPrompt } from "@/lib/prompt-engine";
import { bucketByDay, countByCategory, countByProvider, promptsSince, type CountRow } from "@/lib/analytics";
import { Button } from "@/components/ui/button";

const TREND_DAYS = 14;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const DAY_LABEL = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const DAY_MONTH_LABEL = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function BarRow({ row, max }: { row: CountRow; max: number }) {
  const pct = max > 0 ? Math.round((row.count / max) * 100) : 0;
  return (
    <li className="flex items-center gap-3 text-sm">
      <span className="w-36 shrink-0 truncate text-muted-foreground">{row.label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span className="w-6 shrink-0 text-right font-medium tabular-nums text-foreground">{row.count}</span>
    </li>
  );
}

function BreakdownCard({ title, rows }: { title: string; rows: CountRow[] }) {
  const max = rows.reduce((m, r) => Math.max(m, r.count), 0);
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing here yet.</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {rows.map((row) => (
            <BarRow key={row.label} row={row} max={max} />
          ))}
        </ul>
      )}
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

export default function UsagePage() {
  const { user, loading: authLoading } = useAuth();
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [projectCount, setProjectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    Promise.all([listPrompts(user), listProjects(user)]).then(([promptsResult, projectsResult]) => {
      if (cancelled) return;
      setPrompts(promptsResult.data);
      setProjectCount(projectsResult.data.length);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const trend = bucketByDay(prompts, TREND_DAYS);
  const trendMax = trend.reduce((m, d) => Math.max(m, d.count), 1);
  const trendTotal = trend.reduce((sum, d) => sum + d.count, 0);
  const peakDay = trend.reduce((best, d) => (d.count > best.count ? d : best), trend[0]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 2xl:max-w-6xl">
      <h1 className="font-heading text-3xl text-foreground">Analytics</h1>
      <p className="mt-2 text-sm text-muted-foreground">How you&apos;re using SignalPrompt.</p>

      {loading ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading your activity…
        </p>
      ) : prompts.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-5 py-14 text-center">
          <Sparkles className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">No activity yet</p>
          <p className="max-w-xs text-sm text-muted-foreground">
            Save your first prompt and this page fills in with your activity over time.
          </p>
          <Button asChild size="sm" className="mt-1">
            <Link href="/app">New prompt</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatTile label="Saved prompts" value={prompts.length} />
            <StatTile label="This week" value={promptsSince(prompts, WEEK_MS)} />
            <StatTile label="Projects" value={projectCount} />
            <StatTile label="Top category" value={countByCategory(prompts)[0]?.label ?? "—"} />
          </div>

          <div className="mt-6 rounded-xl border border-border bg-card p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">Activity, last {TREND_DAYS} days</h2>
              <p className="text-xs text-muted-foreground">
                {trendTotal} prompt{trendTotal === 1 ? "" : "s"}
              </p>
            </div>
            <p className="sr-only">
              {trendTotal === 0
                ? `No prompts saved in the last ${TREND_DAYS} days.`
                : `${trendTotal} prompts saved over the last ${TREND_DAYS} days. Busiest day: ${DAY_MONTH_LABEL.format(new Date(peakDay.date))} with ${peakDay.count}.`}
            </p>
            <div aria-hidden="true" className="mt-5 flex h-28 items-stretch gap-1.5">
              {trend.map((bucket) => {
                const date = new Date(bucket.date);
                const heightPct = bucket.count > 0 ? Math.max(6, Math.round((bucket.count / trendMax) * 100)) : 2;
                return (
                  <div key={bucket.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <div
                      title={`${DAY_MONTH_LABEL.format(date)}: ${bucket.count} prompt${bucket.count === 1 ? "" : "s"}`}
                      className="flex w-full flex-1 items-end"
                    >
                      <div
                        className="w-full rounded-t-sm bg-primary"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">{DAY_LABEL.format(date).slice(0, 1)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <BreakdownCard title="By category" rows={countByCategory(prompts)} />
            <BreakdownCard title="By provider" rows={countByProvider(prompts)} />
          </div>
        </>
      )}

      <div className="mt-6 flex items-start gap-2 rounded-lg border border-border bg-stone/50 px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Generation in demo mode happens entirely in your browser, so it never counts
        against a provider quota.
      </div>
    </div>
  );
}
