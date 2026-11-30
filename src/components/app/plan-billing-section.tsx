"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAID_PLAN_IDS, PLANS, TRIAL_DAYS, rupeesToPaise, type PaidPlanId } from "@/lib/plans";
import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";
import type { PlanStatusResult } from "@/app/api/plan/status/route";

const PLAN_FEATURES: Record<PaidPlanId, string[]> = {
  pro: ["70 AI generations / 30 days", "Saved prompt versions & history", "Priority template updates"],
  ultimate: ["120 AI generations / 30 days", "Everything in Pro", "Larger multi-source context per prompt"],
};

export function PlanBillingSection() {
  const router = useRouter();
  const [status, setStatus] = useState<PlanStatusResult | null>(null);

  function refresh() {
    fetch("/api/plan/status")
      .then((res) => res.json())
      .then((data: PlanStatusResult) => setStatus(data))
      .catch(() => {});
  }

  useEffect(refresh, []);

  return (
    <section id="plan" className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6 scroll-mt-20">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Plan & billing</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {status
            ? status.trialExpired
              ? "Your free trial has ended — pick a plan to keep generating with AI."
              : `Current plan: ${status.planName}. ${status.used} / ${status.limit} generations used this ${status.limitPeriod === "day" ? "day" : "period"}${status.planId === "free" && status.trialDaysLeft != null ? ` — ${status.trialDaysLeft} day${status.trialDaysLeft === 1 ? "" : "s"} left in your trial` : ""}.`
            : "Loading…"}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["free", ...PAID_PLAN_IDS] as const).map((planId) => {
          const plan = PLANS[planId];
          const isCurrent = status?.planId === planId;
          return (
            <div
              key={planId}
              className={cn(
                "flex flex-col rounded-lg border p-4",
                isCurrent ? "border-primary bg-primary/5" : "border-border"
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">{plan.name}</p>
                {isCurrent && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {plan.priceRupees === 0 ? "Free" : `₹${plan.priceRupees}`}
                {plan.priceRupees > 0 && <span className="text-xs font-normal text-muted-foreground"> / 30 days</span>}
              </p>
              <ul className="mt-2 flex-1 space-y-1">
                {(planId === "free"
                  ? [`${plan.limit} generations / day`, `${TRIAL_DAYS}-day trial`]
                  : PLAN_FEATURES[planId as PaidPlanId]
                ).map((f) => (
                  <li key={f} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                    {f}
                  </li>
                ))}
              </ul>

              {planId !== "free" && !isCurrent && (
                <RazorpayCheckoutButton
                  className="mt-3 w-full"
                  amount={rupeesToPaise(plan.priceRupees)}
                  planId={planId as PaidPlanId}
                  label={`Switch to ${plan.name} — ₹${plan.priceRupees}`}
                  description={`SignalPrompt ${plan.name} — 30 days`}
                  onPaid={() => {
                    refresh();
                    router.refresh();
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Switching to Pro or Ultimate is a one-time ₹{PLANS.pro.priceRupees}/₹{PLANS.ultimate.priceRupees} charge that
        activates a fresh 30-day window immediately — it replaces your current window rather than stacking, and
        there's no auto-renewal yet, so you'll pay again once it lapses.
      </p>
    </section>
  );
}
