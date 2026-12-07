"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlanStatusResult } from "@/app/api/plan/status/route";

const PLAN_STATUS_REFRESH_EVENT = "plan-status:refresh";

/** Tells every mounted usePlanStatus() instance to re-fetch — e.g. right
 * after a payment succeeds. A plain window event rather than a shared
 * cache/context: every call site already mounts its own independent
 * usePlanStatus(), so this is the smallest way to reach all of them without
 * a full page reload (which was the previous fix — see plan-billing-section
 * .tsx's handlePaid — but that also threw away any in-progress client state
 * on the page, for no reason this event doesn't solve just as well). */
export function refetchPlanStatus(): void {
  window.dispatchEvent(new Event(PLAN_STATUS_REFRESH_EVENT));
}

/** Fetches the signed-in user's current plan/usage from /api/plan/status —
 * the shared fetch every feature-gate UI (trial banner, config panel's
 * category lock, templates browser, input panel's source cap, history's
 * version-history cutoff, the app header's plan badge) needs. Re-fetches on
 * mount and whenever refetchPlanStatus() fires. `status` is null until the
 * fetch resolves (or if it fails) — treat that as "don't gate yet", not
 * "gate as Free", to avoid a flash of locked UI before the real plan loads. */
export function usePlanStatus(): { status: PlanStatusResult | null; loading: boolean } {
  const [status, setStatus] = useState<PlanStatusResult | null>(null);
  const [loading, setLoading] = useState(true);
  // One flag covers every fetchStatus() call this component instance ever
  // makes (the initial one and any later refetchPlanStatus()-triggered
  // ones) — not a fresh `let cancelled` per call, which would only guard
  // the single fetch it closed over and let a later-firing refetch's
  // response still land a setState after unmount.
  const unmounted = useRef(false);

  // No eager setLoading(true) here — `loading` already starts true for the
  // initial fetch, and a later refetchPlanStatus()-triggered call keeps
  // showing the last-known status rather than flashing "Loading…" for what
  // is normally a near-instant re-check (also avoids calling setState
  // synchronously from inside the mount effect below, which Facebook's
  // react-hooks lint flags regardless of how indirectly it happens).
  const fetchStatus = useCallback(() => {
    fetch("/api/plan/status")
      .then((res) => res.json())
      .then((data: PlanStatusResult) => {
        if (!unmounted.current) setStatus(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!unmounted.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    unmounted.current = false;
    fetchStatus();
    window.addEventListener(PLAN_STATUS_REFRESH_EVENT, fetchStatus);
    return () => {
      unmounted.current = true;
      window.removeEventListener(PLAN_STATUS_REFRESH_EVENT, fetchStatus);
    };
  }, [fetchStatus]);

  return { status, loading };
}
