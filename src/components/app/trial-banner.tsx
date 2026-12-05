"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { TRIAL_ENDED_MESSAGE } from "@/lib/plans";
import { usePlanStatus } from "@/lib/use-plan-status";

/** Shown only to a signed-in Free-trial user, anywhere inside the /app shell
 * — days-left while the trial is running, a harder nudge once it's expired.
 * Silent for Pro/Ultimate and for anyone not yet resolved. */
export function TrialBanner() {
  const { status } = usePlanStatus();

  if (!status || status.planId !== "free") return null;

  if (status.trialExpired) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-destructive/10 px-4 py-2 text-sm">
        <span className="flex items-center gap-1.5 text-foreground">
          <Sparkles className="h-4 w-4 text-destructive" />
          {TRIAL_ENDED_MESSAGE}
        </span>
        <Link href="/app/billing" className="font-medium text-primary">
          Upgrade →
        </Link>
      </div>
    );
  }

  const days = status.trialDaysLeft ?? 0;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary/5 px-4 py-2 text-sm">
      <span className="flex items-center gap-1.5 text-foreground">
        <Sparkles className="h-4 w-4 text-primary" />
        {days} day{days === 1 ? "" : "s"} left in your free trial — {status.used}/{status.limit} generations used today.
      </span>
      <Link href="/app/billing" className="font-medium text-primary">
        Compare plans →
      </Link>
    </div>
  );
}
