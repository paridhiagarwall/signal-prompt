"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  PAID_PLAN_IDS,
  PLANS,
  TRIAL_DAYS,
  TRIAL_ENDED_MESSAGE,
  priceForCycle,
  type BillingCycle,
  type PaidPlanId,
} from "@/lib/plans";
import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";
import { refetchPlanStatus, usePlanStatus } from "@/lib/use-plan-status";
import { toast } from "sonner";

const PLAN_FEATURES: Record<PaidPlanId, string[]> = {
  pro: [
    `${PLANS.pro.limit} AI generations / 30 days`,
    `Up to ${PLANS.pro.maxSources} sources per prompt`,
    "Full version history & restore",
    "All 12 templates, all 15 categories",
  ],
  ultimate: [
    `${PLANS.ultimate.limit} AI generations / 30 days`,
    "Unlimited sources per prompt",
    "Everything in Pro",
  ],
};

function daysLeft(expiresAt: string): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
}

export function PlanBillingSection() {
  const { status } = usePlanStatus();
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [confirmTarget, setConfirmTarget] = useState<PaidPlanId | null>(null);
  const [confirmedPlans, setConfirmedPlans] = useState<Set<PaidPlanId>>(new Set());
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  async function handleCancelSubscription() {
    setCancelling(true);
    try {
      const res = await fetch("/api/razorpay/cancel-subscription", { method: "POST" });
      const result: { cancelled: boolean; error: string | null } = await res.json();
      if (!res.ok || !result.cancelled) {
        toast.error(result.error ?? "Could not cancel the subscription — try again shortly.");
        return;
      }
      toast.success("Subscription cancelled — access continues until the end of this period.");
      setCancelDialogOpen(false);
      refetchPlanStatus();
    } catch {
      toast.error("Could not cancel the subscription — try again shortly.");
    } finally {
      setCancelling(false);
    }
  }

  function handlePaid() {
    // Not a full reload — refetchPlanStatus() tells every mounted
    // usePlanStatus() instance (this section, the app header's plan badge,
    // anywhere else) to re-fetch directly, so the freshly activated plan
    // shows up everywhere without the page flash or lost client state a
    // reload would cause. Matches /app/welcome's own soft-navigate pattern
    // for the same "just paid" moment.
    refetchPlanStatus();
  }

  // A real switch away from an unexpired *other* paid plan — not applicable
  // coming from Free (nothing to lose) or re-buying the same plan (that's a
  // renewal, not a switch).
  function needsSwitchConfirm(targetPlanId: PaidPlanId): boolean {
    return Boolean(
      status &&
        status.planId !== "free" &&
        status.planId !== targetPlanId &&
        status.windowEnd &&
        new Date(status.windowEnd) > new Date()
    );
  }

  return (
    <section id="plan" className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6 scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Plan & billing</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {status
              ? status.trialExpired
                ? TRIAL_ENDED_MESSAGE
                : `Current plan: ${status.planName}. ${status.used} / ${status.limit} generations used this ${status.limitPeriod === "day" ? "day" : "period"}${status.planId === "free" && status.trialDaysLeft != null ? ` — ${status.trialDaysLeft} day${status.trialDaysLeft === 1 ? "" : "s"} left in your trial` : ""}${status.windowEnd && status.autoRenews ? ` — ${status.cancelAtPeriodEnd ? `ends ${new Date(status.windowEnd).toLocaleDateString()}, won't renew` : `renews ${new Date(status.windowEnd).toLocaleDateString()}`}` : ""}.`
              : "Loading…"}
          </p>
        </div>

        <div className="inline-flex shrink-0 rounded-lg border border-border p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={cn("rounded-md px-3 py-1.5 font-medium", cycle === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("annual")}
            className={cn("rounded-md px-3 py-1.5 font-medium", cycle === "annual" ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
          >
            Annual · save ~25%
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["free", ...PAID_PLAN_IDS] as const).map((planId) => {
          const plan = PLANS[planId];
          const isCurrent = status?.planId === planId;
          const price = planId === "free" ? 0 : priceForCycle(planId as PaidPlanId, cycle);
          const showConfirmGate = planId !== "free" && needsSwitchConfirm(planId as PaidPlanId) && !confirmedPlans.has(planId as PaidPlanId);
          return (
            <div
              key={planId}
              className={cn(
                "flex min-w-0 flex-col rounded-lg border p-4",
                isCurrent ? "border-primary bg-primary/5" : "border-border"
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">{plan.name}</p>
                {isCurrent && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                    Current{status?.billingCycle ? ` (${status.billingCycle})` : ""}
                  </span>
                )}
              </div>
              <p className="mt-1 text-lg font-bold text-foreground">
                {price === 0 ? "Free" : `₹${price}`}
                {price > 0 && (
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / {cycle === "annual" ? "year" : "30 days"}
                  </span>
                )}
              </p>
              <ul className="mt-2 flex-1 space-y-1">
                {(planId === "free"
                  ? [`${plan.limit} generations / day`, `Up to ${plan.maxSources} sources per prompt`, `${TRIAL_DAYS}-day trial`]
                  : PLAN_FEATURES[planId as PaidPlanId]
                ).map((f) => (
                  <li key={f} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                    {f}
                  </li>
                ))}
              </ul>

              {planId !== "free" && !isCurrent && (
                showConfirmGate ? (
                  <Button variant="outline" className="mt-3 w-full" onClick={() => setConfirmTarget(planId as PaidPlanId)}>
                    Switch to {plan.name}
                  </Button>
                ) : (
                  <RazorpayCheckoutButton
                    mode="subscription"
                    className="mt-3 w-full"
                    planId={planId as PaidPlanId}
                    billingCycle={cycle}
                    label={`Switch to ${plan.name} — ₹${price}`}
                    description={`SignalPrompt ${plan.name} — ${cycle === "annual" ? "annual" : "monthly"} subscription`}
                    onPaid={handlePaid}
                  />
                )
              )}

              {isCurrent && planId !== "free" && status?.autoRenews && !status.cancelAtPeriodEnd && (
                <Button
                  variant="outline"
                  className="mt-3 w-full"
                  onClick={() => setCancelDialogOpen(true)}
                >
                  Cancel subscription
                </Button>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        Pro and Ultimate auto-renew every {cycle === "annual" ? "year" : "month"} until cancelled. Switching plans
        replaces your current subscription immediately — the remaining time on the old one isn&apos;t refunded or
        carried over. Cancelling keeps your access until the end of the period you already paid for; it just won&apos;t renew.
      </p>

      <AlertDialog open={confirmTarget !== null} onOpenChange={(open) => !open && setConfirmTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch plans now?</AlertDialogTitle>
            <AlertDialogDescription>
              {status?.windowEnd &&
                `You have ${daysLeft(status.windowEnd)} day${daysLeft(status.windowEnd) === 1 ? "" : "s"} left on ${status.planName}. Switching to ${confirmTarget ? PLANS[confirmTarget].name : "this plan"} replaces that immediately — the remaining time is not refunded or carried over.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                // Cancel the OLD subscription immediately (not at cycle
                // end) before the new checkout button becomes available —
                // otherwise both would keep renewing in Razorpay and the
                // user gets double-charged next cycle. A legacy one-time-
                // charge row (autoRenews false) has no Razorpay
                // subscription to cancel, so this is skipped for it.
                if (status?.autoRenews) {
                  try {
                    await fetch("/api/razorpay/cancel-subscription", {
                      method: "POST",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ immediate: true }),
                    });
                  } catch {
                    // Best-effort — the new subscription still gets created;
                    // worst case support cancels the old one manually.
                  }
                }
                if (confirmTarget) setConfirmedPlans((prev) => new Set(prev).add(confirmTarget));
                setConfirmTarget(null);
              }}
            >
              Continue to payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelDialogOpen} onOpenChange={(open) => !cancelling && setCancelDialogOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel subscription?</AlertDialogTitle>
            <AlertDialogDescription>
              {status?.windowEnd
                ? `You'll keep access to ${status.planName} until ${new Date(status.windowEnd).toLocaleDateString()} — it just won't renew after that. No refund for the current period.`
                : "Your subscription will stop renewing after the current period. No refund for the current period."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Keep subscription</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelSubscription} disabled={cancelling}>
              {cancelling ? "Cancelling…" : "Cancel subscription"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
