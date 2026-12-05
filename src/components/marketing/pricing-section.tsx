"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";
import { PLANS, TRIAL_DAYS, priceForCycle, rupeesToPaise, type BillingCycle, type PaidPlanId } from "@/lib/plans";

const TIERS: {
  id: "free" | PaidPlanId;
  description: string;
  features: string[];
  highlighted: boolean;
}[] = [
  {
    id: "free",
    description: `A ${TRIAL_DAYS}-day trial — no card needed.`,
    features: [
      `${PLANS.free.limit} AI generations per day`,
      "10 providers, every current model",
      "Prompt library organized into projects, synced to your account",
      "Template gallery",
    ],
    highlighted: false,
  },
  {
    id: "pro",
    description: "For individuals who generate prompts every day.",
    features: [
      `${PLANS.pro.limit} AI generations per month`,
      "Everything in the free trial",
      `Up to ${PLANS.pro.maxSources} sources per prompt`,
      "Full version history & restore",
      "All 12 templates, all 15 categories",
    ],
    highlighted: true,
  },
  {
    id: "ultimate",
    description: "Heavier usage, more generations per month.",
    features: [
      `${PLANS.ultimate.limit} AI generations per month`,
      "Everything in Pro",
      "Unlimited sources per prompt",
    ],
    highlighted: false,
  },
];

export function PricingSection({ withHeading = true }: { withHeading?: boolean }) {
  const { user, configured } = useAuth();
  const router = useRouter();
  const signedIn = configured && Boolean(user);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  return (
    <section id="pricing" className="py-20">
      <div className="mx-auto max-w-6xl px-5">
        {withHeading && (
          <Reveal className="max-w-xl">
            <h2 className="font-heading text-3xl text-foreground sm:text-4xl">Pricing</h2>
            <p className="mt-3 text-muted-foreground">
              Start with a {TRIAL_DAYS}-day free trial, then pick Pro or Ultimate, monthly or
              annual. Paid plans are a one-time charge that activates your window immediately —
              no auto-renewal yet, so you pay again once it lapses.
            </p>
          </Reveal>
        )}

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

        <RevealGroup className="mt-6 grid gap-5 lg:grid-cols-3">
          {TIERS.map((tier) => {
            const plan = PLANS[tier.id];
            const price = tier.id === "free" ? 0 : priceForCycle(tier.id as PaidPlanId, cycle);
            return (
              <RevealItem
                key={tier.id}
                className={cn(
                  "flex min-w-0 flex-col rounded-2xl border p-6",
                  tier.highlighted ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card"
                )}
              >
                <p className="text-sm font-semibold text-foreground">{plan.name}</p>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-foreground">
                    {price === 0 ? "Free" : `₹${price}`}
                  </span>
                  {price > 0 && (
                    <span className="text-sm text-muted-foreground">
                      {" "}
                      / {cycle === "annual" ? "year" : "30 days"}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tier.description}</p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                      {feature}
                    </li>
                  ))}
                </ul>

                {tier.id === "free" ? (
                  <Button asChild className="mt-6" variant={tier.highlighted ? "default" : "outline"}>
                    <Link href={signedIn ? "/app" : "/signup"}>
                      {signedIn ? "Go to workspace" : "Start free trial"}
                    </Link>
                  </Button>
                ) : signedIn ? (
                  <RazorpayCheckoutButton
                    className="mt-6 w-full"
                    amount={rupeesToPaise(price)}
                    planId={tier.id as PaidPlanId}
                    billingCycle={cycle}
                    label={`Subscribe — ₹${price}`}
                    description={`SignalPrompt ${plan.name} — ${cycle === "annual" ? "365 days" : "30 days"}`}
                    onPaid={() => router.push("/app")}
                  />
                ) : (
                  <Button asChild className="mt-6" variant={tier.highlighted ? "default" : "outline"}>
                    <Link href="/signup">Sign up to subscribe</Link>
                  </Button>
                )}
              </RevealItem>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}
