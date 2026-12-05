"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import {
  PAID_PLAN_IDS,
  PLANS,
  TRIAL_DAYS,
  priceForCycle,
  rupeesToPaise,
  type BillingCycle,
  type PaidPlanId,
} from "@/lib/plans";
import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";

/** Only an internal path is a safe post-choice redirect; anything else falls back to /app. */
function safeNext(value: string | null): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/app";
}

/** A fresh signup is younger than this when they land here — anyone older
 * (e.g. an existing user who ends up back at this URL) skips straight past,
 * since this screen is only meant to be seen once, right after signing up. */
const FRESH_ACCOUNT_WINDOW_MS = 5 * 60 * 1000;

function WelcomeInner() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const next = safeNext(useSearchParams().get("next"));
  const [skipChecked, setSkipChecked] = useState(false);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent("/app/welcome")}`);
      return;
    }
    const age = Date.now() - new Date(user.created_at).getTime();
    if (age > FRESH_ACCOUNT_WINDOW_MS) {
      router.replace(next);
      return;
    }
    setSkipChecked(true);
  }, [loading, user, next, router]);

  if (!skipChecked) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="font-heading text-3xl text-foreground">Choose your plan</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Start with a free {TRIAL_DAYS}-day trial, or go straight to Pro/Ultimate if you already know you'll need more.
      </p>

      <div className="mt-6 inline-flex rounded-lg border border-border p-0.5 text-xs">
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

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-5">
          <p className="text-sm font-semibold text-foreground">{PLANS.free.name}</p>
          <p className="mt-2 text-2xl font-bold text-foreground">Free</p>
          <ul className="mt-3 flex-1 space-y-1.5">
            <li className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
              {PLANS.free.limit} generations / day
            </li>
            <li className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
              {TRIAL_DAYS}-day trial, no card needed
            </li>
          </ul>
          <Button className="mt-4" variant="outline" onClick={() => router.push(next)}>
            Continue with free trial
          </Button>
        </div>

        {PAID_PLAN_IDS.map((planId) => {
          const plan = PLANS[planId];
          const price = priceForCycle(planId, cycle);
          return (
            <div
              key={planId}
              className={cn(
                "flex min-w-0 flex-col rounded-xl border p-5",
                planId === "pro" ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card"
              )}
            >
              <p className="text-sm font-semibold text-foreground">{plan.name}</p>
              <p className="mt-2 text-2xl font-bold text-foreground">
                ₹{price}
                <span className="text-xs font-normal text-muted-foreground">
                  {" "}
                  / {cycle === "annual" ? "year" : "30 days"}
                </span>
              </p>
              <ul className="mt-3 flex-1 space-y-1.5">
                <li className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                  {plan.limit} generations / {cycle === "annual" ? "365 days" : "30 days"}
                </li>
                <li className="flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
                  No trial limits
                </li>
              </ul>
              <RazorpayCheckoutButton
                className="mt-4 w-full"
                amount={rupeesToPaise(price)}
                planId={planId as PaidPlanId}
                billingCycle={cycle}
                label={`Pay ₹${price} & continue`}
                description={`SignalPrompt ${plan.name} — ${cycle === "annual" ? "365 days" : "30 days"}`}
                onPaid={() => router.push(next)}
              />
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        You can change plans any time from Billing & usage.
      </p>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={null}>
      <WelcomeInner />
    </Suspense>
  );
}
