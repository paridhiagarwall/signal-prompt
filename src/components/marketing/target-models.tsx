"use client";

import { PROVIDERS } from "@/lib/prompt-engine";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const PROVIDER_NOTES: Record<string, string> = {
  openai: "Separated instructions, context, goals, and response format.",
  anthropic: "Clear context, direct instructions, explicit constraints.",
  google: "Full context used directly, not summarized away.",
  meta: "Explicit, literal task instructions in a plain format.",
  mistralai: "Concise, direct task framing with no extra preamble.",
  deepseek: "Reasoning made explicit for multi-step tasks.",
  "x-ai": "Direct, conversational instructions.",
  qwen: "Explicit structure, native multilingual handling.",
  amazon: "Compact instructions for a fast, cost-efficient model.",
  microsoft: "Compact instructions for a small, efficient model.",
};

export function TargetModels() {
  return (
    <section id="targets" className="border-b border-border py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
            Built for the tools you already use
          </h2>
          <p className="mt-3 text-muted-foreground">
            Pick a provider, then the specific model, and SignalPrompt adapts structure and
            phrasing to it. Model availability and direct execution are separate from prompt
            generation, and SignalPrompt is not affiliated with these providers.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROVIDERS.map((provider) => (
            <RevealItem key={provider.id} className="rounded-xl border border-border bg-card p-5">
              <p className="text-base font-semibold text-foreground">{provider.label}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {PROVIDER_NOTES[provider.id]}
              </p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
