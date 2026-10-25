"use client";

import { TARGET_MODEL_DESCRIPTIONS, TARGET_MODEL_LABELS, TARGET_MODELS } from "@/lib/prompt-engine";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

export function TargetModels() {
  return (
    <section id="targets" className="border-b border-border py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
            Built for the tools you already use
          </h2>
          <p className="mt-3 text-muted-foreground">
            SignalPrompt adapts structure and phrasing to your target model. Model
            availability and direct execution are separate from prompt generation, and
            SignalPrompt is not affiliated with these providers.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TARGET_MODELS.filter((m) => m !== "other").map((model) => (
            <RevealItem key={model} className="rounded-xl border border-border bg-card p-5">
              <p className="text-base font-semibold text-foreground">
                {TARGET_MODEL_LABELS[model]}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {TARGET_MODEL_DESCRIPTIONS[model]}
              </p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
