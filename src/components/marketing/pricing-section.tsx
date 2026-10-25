"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "Create a free account to use the full workspace.",
    features: [
      "Unlimited generations",
      "10 providers, every current model",
      "Prompt library organized into projects, synced to your account",
      "Template gallery",
    ],
    cta: "Start creating",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$12",
    period: "/ month",
    description: "For individuals who generate prompts every day.",
    features: [
      "Everything in Free",
      "Connected AI provider (when configured)",
      "Saved prompt versions & history",
      "Priority template updates",
    ],
    cta: "Start creating",
    highlighted: true,
  },
  {
    name: "Power User",
    price: "$29",
    period: "/ month",
    description: "Heavier usage, more sources per prompt, finer controls.",
    features: [
      "Everything in Pro",
      "Larger multi-source context per prompt",
      "Custom output format presets",
      "Early access to new categories",
    ],
    cta: "Start creating",
    highlighted: false,
  },
  {
    name: "Team",
    price: "Custom",
    period: "",
    description: "Shared templates and a prompt library across your team.",
    features: [
      "Everything in Power User",
      "Shared template library",
      "Centralized usage overview",
      "Admin controls",
    ],
    cta: "Talk to us",
    highlighted: false,
  },
];

export function PricingSection({ withHeading = true }: { withHeading?: boolean }) {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  return (
    <section id="pricing" className="py-20">
      <div className="mx-auto max-w-6xl px-5">
        {withHeading && (
          <Reveal className="max-w-xl">
            <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
              Proposed pricing
            </h2>
            <p className="mt-3 text-muted-foreground">
              These plans are proposed and not yet billable. Every feature is free to use
              today with a signed-in account.
            </p>
          </Reveal>
        )}

        <RevealGroup className="mt-10 grid gap-5 lg:grid-cols-4">
          {TIERS.map((tier) => (
            <RevealItem
              key={tier.name}
              className={cn(
                "flex flex-col rounded-2xl border p-6",
                tier.highlighted
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border bg-card"
              )}
            >
              <p className="text-sm font-semibold text-foreground">{tier.name}</p>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground">{tier.price}</span>
                {tier.period && (
                  <span className="text-sm text-muted-foreground">{tier.period}</span>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {tier.description}
              </p>
              <ul className="mt-5 flex-1 space-y-2.5">
                {tier.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                asChild
                className="mt-6"
                variant={tier.highlighted ? "default" : "outline"}
              >
                {tier.cta === "Start creating" && !signedIn ? (
                  <Link href="/signup">Start a free trial</Link>
                ) : (
                  <Link href="/app">{tier.cta}</Link>
                )}
              </Button>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
