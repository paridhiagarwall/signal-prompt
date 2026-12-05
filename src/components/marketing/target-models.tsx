"use client";

import Link from "next/link";
import { PROVIDERS } from "@/lib/prompt-engine";
import { PROVIDER_NOTES } from "@/lib/provider-notes";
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
            Pick a provider, then the specific model, and SignalPrompt adapts structure and
            phrasing to it. Model availability and direct execution are separate from prompt
            generation, and SignalPrompt is not affiliated with these providers.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROVIDERS.map((provider) => (
            <RevealItem key={provider.id}>
              <Link
                href={`/for/${provider.id}`}
                className="block h-full rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
              >
                <p className="text-base font-semibold text-foreground">{provider.label}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {PROVIDER_NOTES[provider.id]}
                </p>
              </Link>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
