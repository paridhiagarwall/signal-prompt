/**
 * The 3 real, billed plans. Free is a time-boxed trial (not "free forever") —
 * after TRIAL_DAYS from signup, generation is blocked until the user pays for
 * Pro or Ultimate. Paid plans are a manual one-time charge that activates a
 * 30-day window, NOT an auto-renewing subscription (Standard Checkout has no
 * recurring billing) — the user re-pays after it lapses. See razorpay.ts.
 */
export type PlanId = "free" | "pro" | "ultimate";
export type PaidPlanId = Exclude<PlanId, "free">;

export const PAID_PLAN_IDS: PaidPlanId[] = ["pro", "ultimate"];

export const TRIAL_DAYS = 17;
export const PAID_PERIOD_DAYS = 30;

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceRupees: number;
  /** Generations allowed per window. Free resets daily; paid plans reset every PAID_PERIOD_DAYS. */
  limit: number;
  limitPeriod: "day" | "month";
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: { id: "free", name: "Free", priceRupees: 0, limit: 2, limitPeriod: "day" },
  pro: { id: "pro", name: "Pro", priceRupees: 49, limit: 70, limitPeriod: "month" },
  ultimate: { id: "ultimate", name: "Ultimate", priceRupees: 99, limit: 120, limitPeriod: "month" },
};

export function isPaidPlanId(value: string): value is PaidPlanId {
  return value === "pro" || value === "ultimate";
}

/** Single source of truth for this copy — states the actual terms (2/day,
 * 17 days) rather than a bare "your trial has ended", so every place that
 * shows it (the banner, the blocked output card, Settings) stays consistent. */
export const TRIAL_ENDED_MESSAGE = `Your ${TRIAL_DAYS}-day trial (${PLANS.free.limit} prompts/day) is over — upgrade to keep generating with AI.`;

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
