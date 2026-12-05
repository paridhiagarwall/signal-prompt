"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";
import { PLANS, TRIAL_DAYS, rupeesToPaise, type PaidPlanId } from "@/lib/plans";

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

  return (
    <section id="pricing" className="py-20">
      <div className="mx-auto max-w-6xl px-5">
        {withHeading && (
          <Reveal className="max-w-xl">
            <h2 className="font-heading text-3xl text-foreground sm:text-4xl">Pricing</h2>
            <p className="mt-3 text-muted-foreground">
              Start with a {TRIAL_DAYS}-day free trial, then pick Pro or Ultimate. Paid plans
              are billed as a one-time ₹{PLANS.pro.priceRupees}/₹{PLANS.ultimate.priceRupees}
              {" "}charge that activates 30 days of generations — no auto-renewal yet, so you
              pay again once it lapses.
            </p>
          </Reveal>
        )}

        <RevealGroup className="mt-10 grid gap-5 lg:grid-cols-3">
          {TIERS.map((tier) => {
            const plan = PLANS[tier.id];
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
                    {plan.priceRupees === 0 ? "Free" : `₹${plan.priceRupees}`}
                  </span>
                  {plan.priceRupees > 0 && <span className="text-sm text-muted-foreground">/ 30 days</span>}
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
                    amount={rupeesToPaise(plan.priceRupees)}
                    planId={tier.id}
                    label={`Subscribe — ₹${plan.priceRupees}`}
                    description={`SignalPrompt ${plan.name} — 30 days`}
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
