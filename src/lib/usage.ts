/**
 * Server-only. Decides which plan a signed-in user is on right now and
 * whether they still have generations left in the current window, then (on
 * success) logs the generation that consumes one. Only called from
 * generate-action.ts — demo-mode generations never reach this, since they
 * cost nothing and aren't what the plans are rationing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { PAID_PERIOD_DAYS, PLANS, TRIAL_DAYS, type PlanId } from "./plans";
import type { Database } from "./supabase/types";

export interface PlanStatus {
  planId: PlanId;
  limit: number;
  used: number;
  windowStart: Date;
  /** null for the free trial's daily window — it just rolls to the next day. */
  windowEnd: Date | null;
  /** Free plan only, once TRIAL_DAYS have passed since signup with no paid plan active. */
  trialExpired: boolean;
  /** Free plan only — whole days left before the trial ends (0 on its last day, never negative). null on a paid plan. */
  trialDaysLeft: number | null;
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function getPlanStatus(
  supabase: SupabaseClient<Database>,
  user: User
): Promise<PlanStatus> {
  const { data: paidPlan } = await supabase
    .from("user_plans")
    .select("plan_id, started_at, expires_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const now = new Date();
  const stillActive = paidPlan && new Date(paidPlan.expires_at) > now;

  const windowStart = stillActive
    ? new Date(paidPlan.started_at)
    : startOfUtcDay(now);
  const windowEnd = stillActive ? new Date(paidPlan.expires_at) : null;
  const planId: PlanId = stillActive ? (paidPlan.plan_id as PlanId) : "free";

  const trialEndsAt = new Date(user.created_at).getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000;
  const trialExpired = planId === "free" && Date.now() > trialEndsAt;
  const trialDaysLeft =
    planId === "free" ? Math.max(0, Math.ceil((trialEndsAt - Date.now()) / (24 * 60 * 60 * 1000))) : null;

  const { count } = await supabase
    .from("generation_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", windowStart.toISOString());

  return {
    planId,
    limit: PLANS[planId].limit,
    used: count ?? 0,
    windowStart,
    windowEnd,
    trialExpired,
    trialDaysLeft,
  };
}

export type QuotaCheck =
  | { allowed: true }
  | { allowed: false; reason: "trial_expired" | "quota_exceeded" };

/** Checks the limit and, if there's room, logs this generation immediately —
 * callers must only call this right before actually using the real provider,
 * never speculatively, since it consumes on check. */
export async function checkAndConsumeQuota(
  supabase: SupabaseClient<Database>,
  user: User
): Promise<QuotaCheck> {
  const status = await getPlanStatus(supabase, user);
  if (status.trialExpired) return { allowed: false, reason: "trial_expired" };
  if (status.used >= status.limit) return { allowed: false, reason: "quota_exceeded" };

  await supabase.from("generation_log").insert({ user_id: user.id });
  return { allowed: true };
}

export function paidPlanExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + PAID_PERIOD_DAYS * 24 * 60 * 60 * 1000);
}
