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
  | { allowed: true; logId: string }
  | { allowed: false; reason: "trial_expired" | "quota_exceeded" };

/** Checks the limit and, if there's room, logs this generation immediately —
 * callers must only call this right before actually using the real provider,
 * never speculatively, since it consumes on check. The returned logId's row
 * has no cost yet — call recordGenerationCost() once the real call completes. */
export async function checkAndConsumeQuota(
  supabase: SupabaseClient<Database>,
  user: User
): Promise<QuotaCheck> {
  const status = await getPlanStatus(supabase, user);
  if (status.trialExpired) return { allowed: false, reason: "trial_expired" };
  if (status.used >= status.limit) return { allowed: false, reason: "quota_exceeded" };

  const { data } = await supabase.from("generation_log").insert({ user_id: user.id }).select("id").single();
  return { allowed: true, logId: data!.id };
}

/** Fills in the real cost on an already-logged generation, once the provider
 * reports it. Best-effort — a failed update here never fails the generation
 * itself, since the quota was already correctly consumed at insert time. */
export async function recordGenerationCost(
  supabase: SupabaseClient<Database>,
  logId: string,
  costUsd: number | null
): Promise<void> {
  if (costUsd == null) return;
  await supabase.from("generation_log").update({ cost_usd: costUsd }).eq("id", logId);
}

export function paidPlanExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + PAID_PERIOD_DAYS * 24 * 60 * 60 * 1000);
}

export interface ExpenseEntry {
  id: string;
  createdAt: string;
  costUsd: number | null;
}

export interface ExpenseHistory {
  totalUsd: number;
  entries: ExpenseEntry[];
}

/** Shared-key generations only — a user's own BYOK key is never logged here
 * (see checkAndConsumeQuota's caller), so this is genuinely this deployment's
 * spend on that user's behalf, not their total usage. */
export async function getExpenseHistory(
  supabase: SupabaseClient<Database>,
  user: User,
  limit = 50
): Promise<ExpenseHistory> {
  const { data } = await supabase
    .from("generation_log")
    .select("id, created_at, cost_usd")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  const entries = (data ?? []).map((row) => ({ id: row.id, createdAt: row.created_at, costUsd: row.cost_usd }));
  const totalUsd = entries.reduce((sum, e) => sum + (e.costUsd ?? 0), 0);
  return { totalUsd, entries };
}

export interface PaymentEntry {
  id: string;
  createdAt: string;
  planId: string | null;
  amount: number;
  currency: string;
  status: string;
}

export async function getPaymentHistory(
  supabase: SupabaseClient<Database>,
  user: User,
  limit = 20
): Promise<PaymentEntry[]> {
  const { data } = await supabase
    .from("payments")
    .select("id, created_at, plan_id, amount, currency, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    planId: row.plan_id,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
  }));
}
