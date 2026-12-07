/**
 * The 3 real, billed plans. Free is a time-boxed trial (not "free forever") —
 * after TRIAL_DAYS from signup, generation is blocked until the user pays for
 * Pro or Ultimate. Paid plans are Razorpay Subscriptions (auto-renewing) as
 * of the `pro`/`ultimate` subscription rollout — see razorpay.ts and
 * usage.ts's finalizeSubscriptionCharge(). A user already on the older
 * one-time-charge flow (fixed-length window, no renewal) keeps that window
 * unchanged until it naturally expires; only new purchases go through
 * Subscriptions now (see RAZORPAY_PLAN_ID_* below and create-order/route.ts's
 * own comment on why it's still kept around for that transition).
 *
 * Prices/limits here are the India-domestic-anchored numbers from
 * research/04-india-pricing-plan.md, not a USD conversion — see that doc
 * for the reasoning and the (thin) margin check against real API cost.
 */
export type PlanId = "free" | "pro" | "ultimate";
export type PaidPlanId = Exclude<PlanId, "free">;
export type BillingCycle = "monthly" | "annual";

export const PAID_PLAN_IDS: PaidPlanId[] = ["pro", "ultimate"];

export const TRIAL_DAYS = 17;
export const PAID_PERIOD_DAYS = 30;
export const ANNUAL_PERIOD_DAYS = 365;

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceRupees: number;
  /** Annual price (not priceRupees × 12 — a real discount, ~25% off). Only meaningful for paid plans. */
  priceRupeesAnnual: number;
  /** Generations allowed per window. Free resets daily; paid plans reset every PAID_PERIOD_DAYS/ANNUAL_PERIOD_DAYS. */
  limit: number;
  limitPeriod: "day" | "month";
  /** Max source attachments per generation — enforced server-side in generate-action.ts, since it affects real AI-provider cost. */
  maxSources: number;
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: { id: "free", name: "Free", priceRupees: 0, priceRupeesAnnual: 0, limit: 2, limitPeriod: "day", maxSources: 3 },
  pro: {
    id: "pro",
    name: "Pro",
    priceRupees: 199,
    priceRupeesAnnual: 1799,
    limit: 60,
    limitPeriod: "month",
    maxSources: 10,
  },
  ultimate: {
    id: "ultimate",
    name: "Ultimate",
    priceRupees: 499,
    priceRupeesAnnual: 4499,
    limit: 150,
    limitPeriod: "month",
    maxSources: Infinity,
  },
};

export function isPaidPlanId(value: string): value is PaidPlanId {
  return value === "pro" || value === "ultimate";
}

export function isBillingCycle(value: string): value is BillingCycle {
  return value === "monthly" || value === "annual";
}

export function priceForCycle(planId: PaidPlanId, cycle: BillingCycle): number {
  return cycle === "annual" ? PLANS[planId].priceRupeesAnnual : PLANS[planId].priceRupees;
}

/** Razorpay Plan objects are created once in the Dashboard (their own ID
 * space, immutable — a price change needs a new Plan object, not an edit)
 * and pasted here as env vars, the same convention as RAZORPAY_KEY_ID. 4
 * total: one per (paid plan × billing cycle). */
const RAZORPAY_PLAN_ID_ENV: Record<PaidPlanId, Record<BillingCycle, string | undefined>> = {
  pro: {
    monthly: process.env.RAZORPAY_PLAN_ID_PRO_MONTHLY,
    annual: process.env.RAZORPAY_PLAN_ID_PRO_ANNUAL,
  },
  ultimate: {
    monthly: process.env.RAZORPAY_PLAN_ID_ULTIMATE_MONTHLY,
    annual: process.env.RAZORPAY_PLAN_ID_ULTIMATE_ANNUAL,
  },
};

export function razorpayPlanIdFor(planId: PaidPlanId, cycle: BillingCycle): string | undefined {
  return RAZORPAY_PLAN_ID_ENV[planId][cycle];
}

/** All 4 Razorpay Plan IDs present — gates the subscription checkout path
 * independently of isRazorpayConfigured(), since the key pair can be set
 * while the Dashboard-side Plan objects are still being created. */
export function isSubscriptionsConfigured(): boolean {
  return PAID_PLAN_IDS.every((planId) =>
    (["monthly", "annual"] as const).every((cycle) => Boolean(razorpayPlanIdFor(planId, cycle)))
  );
}

/** Razorpay Subscriptions require a finite total_count — there's no literal
 * "forever." These read as effectively unlimited to a user (10y monthly,
 * 20y annual) while avoiding ever hitting Razorpay's "completed" status in
 * practice. A subscription still renews every cycle until cancelled; this
 * isn't a forced-renewal deadline. */
export function totalCountFor(cycle: BillingCycle): number {
  return cycle === "annual" ? 20 : 120;
}

/** Single source of truth for this copy — states the actual terms (2/day,
 * 17 days) rather than a bare "your trial has ended", so every place that
 * shows it (the banner, the blocked output card, Settings) stays consistent. */
export const TRIAL_ENDED_MESSAGE = `Your ${TRIAL_DAYS}-day trial (${PLANS.free.limit} prompts/day) is over — upgrade to keep generating with AI.`;

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
