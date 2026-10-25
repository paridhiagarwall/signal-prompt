"use client";

import { ArrowRight } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const EXAMPLES = [
  {
    from: "\"an app that helps freelancers track invoices, kind of like a simple accounting thing\"",
    to: "A structured PRD: problem statement, target user, MVP scope, out-of-scope items, and success metrics for an invoice-tracking tool.",
  },
  {
    from: "[Screenshot of a settings page with three toggles and a save button]",
    to: "A frontend implementation prompt ready for your target model: exact layout, spacing, component list, and default/hover/disabled states.",
  },
  {
    from: "Meeting notes: \"cut the survey step, ship onboarding behind a flag, QA by Friday\"",
    to: "An actionable development prompt with scoped tasks, the feature-flag requirement, and a Friday QA checkpoint called out explicitly.",
  },
  {
    from: "Voice-note transcript about customer churn complaints from the last two support calls",
    to: "A structured research prompt: research questions, evidence to gather, and the comparison format for the findings.",
  },
];

export function ExampleTransformations() {
  return (
    <section className="overflow-x-hidden border-b border-border bg-stone/40 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
            See it in motion
          </h2>
          <p className="mt-3 text-muted-foreground">
            Rough, unstructured input on the left. A ready-to-run prompt on the right.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-5 lg:grid-cols-2">
          {EXAMPLES.map((example, i) => (
            <RevealItem
              key={i}
              direction={i % 2 === 0 ? "left" : "right"}
              className="grid gap-0 overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-[1fr_auto_1fr]"
            >
              <div className="border-l-2 border-border p-5 pl-[18px]">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
                  Input
                </p>
                <p className="mt-2 text-sm leading-relaxed text-foreground">{example.from}</p>
              </div>
              <div className="flex items-center justify-center border-t border-border bg-accent/40 p-3 sm:border-t-0 sm:border-x">
                <ArrowRight className="h-4 w-4 shrink-0 text-primary sm:rotate-0" />
              </div>
              <div className="border-t border-border p-5 pl-[18px] sm:border-t-0 sm:border-l-2 sm:border-l-teal">
                <p className="flex items-center gap-1.5 text-xs font-medium text-teal-text">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                  Generated prompt
                </p>
                <p className="mt-2 text-sm leading-relaxed text-foreground">{example.to}</p>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
