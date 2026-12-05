"use client";

import { useEffect, useState } from "react";
import type { PlanStatusResult } from "@/app/api/plan/status/route";

/** Fetches the signed-in user's current plan/usage once per mount from
 * /api/plan/status — the shared fetch every feature-gate UI (trial banner,
 * config panel's category lock, templates browser, input panel's source
 * cap, history's version-history cutoff) needs. `status` is null until the
 * fetch resolves (or if it fails) — treat that as "don't gate yet", not
 * "gate as Free", to avoid a flash of locked UI before the real plan loads. */
export function usePlanStatus(): { status: PlanStatusResult | null; loading: boolean } {
  const [status, setStatus] = useState<PlanStatusResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/plan/status")
      .then((res) => res.json())
      .then((data: PlanStatusResult) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { status, loading };
}
