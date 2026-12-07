/**
 * Server-only. Decides which plan a signed-in user is on right now and
 * whether they still have generations left in the current window, then (on
 * success) logs the generation that consumes one. Only called from
 * generate-action.ts — demo-mode generations never reach this, since they
 * cost nothing and aren't what the plans are rationing.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { ANNUAL_PERIOD_DAYS, PAID_PERIOD_DAYS, PLANS, TRIAL_DAYS, isPaidPlanId, type BillingCycle, type PlanId } from "./plans";
import { FREE_CATEGORY_IDS } from "./prompt-engine/constants";
import type { PromptCategory } from "./prompt-engine/types";
import type { Database } from "./supabase/types";

export interface PlanStatus {
  planId: PlanId;
  limit: number;
  used: number;
  windowStart: Date;
  /** null for the free trial's daily window — it just rolls to the next day. */
  windowEnd: Date | null;
  /** Which cycle the active paid plan was bought under. null on Free. */
  billingCycle: BillingCycle | null;
  /** Free plan only, once TRIAL_DAYS have passed since signup with no paid plan active. */
  trialExpired: boolean;
  /** Free plan only — whole days left before the trial ends (0 on its last day, never negative). null on a paid plan. */
  trialDaysLeft: number | null;
  /** True for a Razorpay Subscription (renews on its own via the
   * subscription.charged webhook); false for the older one-time-charge flow
   * (fixed window, no renewal) and for Free. Doesn't affect `stillActive` —
   * that's still just `expires_at > now` either way. */
  autoRenews: boolean;
  /** Only meaningful when autoRenews is true: the user has cancelled, so
   * access still rides out to windowEnd but won't renew past it. */
  cancelAtPeriodEnd: boolean;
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
    .select("plan_id, started_at, expires_at, billing_cycle, auto_renews, cancel_at_period_end")
    .eq("user_id", user.id)
    .maybeSingle();

  const now = new Date();
  const stillActive = paidPlan && new Date(paidPlan.expires_at) > now;

  const windowStart = stillActive
    ? new Date(paidPlan.started_at)
    : startOfUtcDay(now);
  const windowEnd = stillActive ? new Date(paidPlan.expires_at) : null;
  const planId: PlanId = stillActive ? (paidPlan.plan_id as PlanId) : "free";
  const billingCycle: BillingCycle | null = stillActive ? (paidPlan.billing_cycle as BillingCycle) : null;
  const autoRenews = Boolean(stillActive && paidPlan.auto_renews);
  const cancelAtPeriodEnd = Boolean(stillActive && paidPlan.cancel_at_period_end);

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
    billingCycle,
    trialExpired,
    trialDaysLeft,
    autoRenews,
    cancelAtPeriodEnd,
  };
}

export type QuotaCheck =
  | { allowed: true; logId: string; planId: PlanId }
  | { allowed: false; reason: "trial_expired" | "quota_exceeded" };

/** Checks the limit and, if there's room, logs this generation immediately —
 * callers must only call this right before actually using the real provider,
 * never speculatively, since it consumes on check. The returned logId's row
 * has no cost yet — call recordGenerationCost() once the real call completes.
 * Pass a `status` already fetched by the caller (e.g. for feature-gate
 * checks that need it too) to skip a redundant getPlanStatus() round trip. */
export async function checkAndConsumeQuota(
  supabase: SupabaseClient<Database>,
  user: User,
  status?: PlanStatus
): Promise<QuotaCheck> {
  status ??= await getPlanStatus(supabase, user);
  if (status.trialExpired) return { allowed: false, reason: "trial_expired" };
  if (status.used >= status.limit) return { allowed: false, reason: "quota_exceeded" };

  const { data } = await supabase.from("generation_log").insert({ user_id: user.id }).select("id").single();
  return { allowed: true, logId: data!.id, planId: status.planId };
}

export type FeatureGateCheck =
  | { allowed: true }
  | { allowed: false; reason: "too_many_sources" | "category_locked" };

/** Pure — no DB access, easy to unit test. Applies regardless of whether the
 * generation uses the shared key or the user's own BYOK key: these gate the
 * *product*, not who's paying for the AI call (unlike generation quota,
 * which only rations the shared key). */
export function checkFeatureGates(
  planId: PlanId,
  sourceCount: number,
  category: PromptCategory
): FeatureGateCheck {
  if (sourceCount > PLANS[planId].maxSources) {
    return { allowed: false, reason: "too_many_sources" };
  }
  if (planId === "free" && !FREE_CATEGORY_IDS.includes(category)) {
    return { allowed: false, reason: "category_locked" };
  }
  return { allowed: true };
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

export function paidPlanExpiry(from: Date = new Date(), cycle: BillingCycle = "monthly"): Date {
  const days = cycle === "annual" ? ANNUAL_PERIOD_DAYS : PAID_PERIOD_DAYS;
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

/** Activates (or replaces — see razorpay docs on no-proration) a paid plan
 * for a user. Idempotent in the sense that calling it twice in immediate
 * succession just resets the same window to "now" again — callers (verify-
 * payment, the webhook) must check payments.status !== "paid" BEFORE calling
 * this, so a duplicate event is a true no-op rather than re-running it. */
export async function activatePaidPlan(
  supabase: SupabaseClient<Database>,
  userId: string,
  planId: PaidPlanIdLike,
  billingCycle: BillingCycle
): Promise<void> {
  const expiresAt = paidPlanExpiry(new Date(), billingCycle);
  await supabase.from("user_plans").upsert(
    {
      user_id: userId,
      plan_id: planId,
      started_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
      billing_cycle: billingCycle,
    },
    { onConflict: "user_id" }
  );
}

type PaidPlanIdLike = Exclude<PlanId, "free">;

export interface FinalizePaidOrderResult {
  ok: boolean;
  /** true if this order's payments row was already "paid" before this call
   * — the caller (verify-payment or the webhook) should treat this as a
   * successful no-op, never as an error, and never call activatePaidPlan again. */
  alreadyProcessed: boolean;
}

/** The ONE place that marks an order paid and activates its plan — shared by
 * the client-triggered verify-payment route and the server-to-server
 * webhook, so a duplicate webhook delivery racing (or following) a client
 * verify call can never double-extend plan_expires_at. Each caller is
 * responsible for its own authentication (checkout signature vs. webhook
 * signature) BEFORE calling this — this function trusts that the payment is
 * genuinely captured. */
export async function finalizePaidOrder(
  supabase: SupabaseClient<Database>,
  params: { razorpayOrderId: string; razorpayPaymentId: string }
): Promise<FinalizePaidOrderResult> {
  const { data: existing } = await supabase
    .from("payments")
    .select("status, user_id, plan_id, billing_cycle")
    .eq("razorpay_order_id", params.razorpayOrderId)
    .maybeSingle();

  if (!existing) return { ok: false, alreadyProcessed: false };
  if (existing.status === "paid") return { ok: true, alreadyProcessed: true };

  const { error } = await supabase
    .from("payments")
    .update({ status: "paid", razorpay_payment_id: params.razorpayPaymentId, verified_at: new Date().toISOString() })
    .eq("razorpay_order_id", params.razorpayOrderId);
  if (error) return { ok: false, alreadyProcessed: false };

  if (existing.plan_id && isPaidPlanId(existing.plan_id)) {
    const cycle: BillingCycle = existing.billing_cycle === "annual" ? "annual" : "monthly";
    await activatePaidPlan(supabase, existing.user_id, existing.plan_id, cycle);
  }

  return { ok: true, alreadyProcessed: false };
}

/** Marks an order failed — shared by verify-payment's signature-mismatch
 * branch and the webhook's payment.failed handler. Idempotent: updating an
 * already-"paid" or already-"failed" row to "failed" is harmless, but never
 * overwrites a "paid" row (a late failure event for an order that
 * subsequently succeeded elsewhere must not un-pay it). */
export async function markOrderFailed(
  supabase: SupabaseClient<Database>,
  params: { razorpayOrderId: string; razorpayPaymentId?: string }
): Promise<void> {
  await supabase
    .from("payments")
    .update({ status: "failed", razorpay_payment_id: params.razorpayPaymentId })
    .eq("razorpay_order_id", params.razorpayOrderId)
    .neq("status", "paid");
}

export interface FinalizeSubscriptionChargeResult {
  ok: boolean;
  /** true if this billing cycle's charge was already recorded (a duplicate
   * webhook delivery for the SAME cycle) — the caller should treat this as
   * a successful no-op. Unlike finalizePaidOrder's one-shot "paid" flag,
   * this subscription recurs: "already processed" has to mean "already
   * processed THIS cycle," checked by comparing current_period_end, not by
   * a status that's only ever set once. */
  alreadyProcessed: boolean;
}

/** The subscription analogue of finalizePaidOrder() — called from
 * subscription.charged (the renewal webhook event) and from the
 * client-triggered verify-subscription-payment fast path, same
 * webhook-is-source-of-truth relationship as the order flow. Idempotent per
 * billing cycle: a duplicate delivery for a cycle already recorded no-ops;
 * a genuinely later cycle's end date advances both tables. Each caller is
 * responsible for its own authentication (checkout signature vs. webhook
 * signature) BEFORE calling this, same contract as finalizePaidOrder. */
export async function finalizeSubscriptionCharge(
  supabase: SupabaseClient<Database>,
  params: { razorpaySubscriptionId: string; currentPeriodEnd: Date }
): Promise<FinalizeSubscriptionChargeResult> {
  const { data: existing } = await supabase
    .from("subscriptions")
    .select("user_id, plan_id, billing_cycle, current_period_end, cancel_at_period_end")
    .eq("razorpay_subscription_id", params.razorpaySubscriptionId)
    .maybeSingle();

  if (!existing) return { ok: false, alreadyProcessed: false };
  if (!isPaidPlanId(existing.plan_id)) return { ok: false, alreadyProcessed: false };

  const stored = existing.current_period_end ? new Date(existing.current_period_end) : null;
  if (stored && params.currentPeriodEnd <= stored) {
    return { ok: true, alreadyProcessed: true };
  }

  const nowIso = new Date().toISOString();
  await supabase
    .from("subscriptions")
    .update({ status: "active", current_period_end: params.currentPeriodEnd.toISOString(), updated_at: nowIso })
    .eq("razorpay_subscription_id", params.razorpaySubscriptionId);

  const cycle: BillingCycle = existing.billing_cycle === "annual" ? "annual" : "monthly";
  await supabase.from("user_plans").upsert(
    {
      user_id: existing.user_id,
      plan_id: existing.plan_id,
      started_at: nowIso,
      expires_at: params.currentPeriodEnd.toISOString(),
      billing_cycle: cycle,
      razorpay_subscription_id: params.razorpaySubscriptionId,
      auto_renews: true,
      cancel_at_period_end: existing.cancel_at_period_end,
    },
    { onConflict: "user_id" }
  );

  return { ok: true, alreadyProcessed: false };
}

/** Mirrors a Razorpay subscription status onto `subscriptions` only —
 * display/record-keeping, no `user_plans` side effects. Access is always
 * governed by `expires_at` (see getPlanStatus's stillActive check), which
 * is already correct for every one of these statuses: cancelled/halted/
 * paused/completed all just mean "no further renewal will happen," not
 * "access ends right now" — the user keeps what they already paid for
 * until expires_at, exactly like the one-time-charge flow always has. */
export async function updateSubscriptionStatus(
  supabase: SupabaseClient<Database>,
  razorpaySubscriptionId: string,
  status: string
): Promise<void> {
  await supabase
    .from("subscriptions")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("razorpay_subscription_id", razorpaySubscriptionId);
}

/** Called from both the cancel-subscription route (optimistic fast path,
 * right after the Razorpay API call succeeds) and the webhook's
 * subscription.cancelled event (the async confirmation) — same
 * fast-path-then-webhook-confirms pattern used everywhere else in this
 * file. Idempotent: setting cancel_at_period_end=true twice is harmless.
 * Deliberately does NOT touch expires_at/auto_renews — access still rides
 * out to the existing window, see updateSubscriptionStatus's doc comment. */
export async function confirmSubscriptionCancellation(
  supabase: SupabaseClient<Database>,
  razorpaySubscriptionId: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  await supabase
    .from("subscriptions")
    .update({ status: "cancelled", cancel_at_period_end: true, updated_at: nowIso })
    .eq("razorpay_subscription_id", razorpaySubscriptionId);
  await supabase
    .from("user_plans")
    .update({ cancel_at_period_end: true, updated_at: nowIso })
    .eq("razorpay_subscription_id", razorpaySubscriptionId);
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
  billingCycle: string | null;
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
    .select("id, created_at, plan_id, billing_cycle, amount, currency, status")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  return (data ?? []).map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    planId: row.plan_id,
    billingCycle: row.billing_cycle,
    amount: row.amount,
    currency: row.currency,
    status: row.status,
  }));
}
