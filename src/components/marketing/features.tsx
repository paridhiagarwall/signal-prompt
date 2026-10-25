"use client";

import { Layers, ShieldCheck, GitBranch, FileStack, SlidersHorizontal, FolderKanban } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const FEATURES = [
  {
    icon: Layers,
    title: "Multi-source context",
    body: "Combine transcripts, screenshots, documents, and notes into one normalized context before anything gets generated.",
  },
  {
    icon: SlidersHorizontal,
    title: "Model-aware adaptation",
    body: "The same request produces different instructions depending on which provider and model you're targeting — OpenAI, Anthropic, Google, and seven more, because each one needs something different.",
  },
  {
    icon: ShieldCheck,
    title: "Conflicts surfaced, not hidden",
    body: "Contradictory requirements and missing information are flagged, not silently resolved for you.",
  },
  {
    icon: GitBranch,
    title: "Iterate without losing history",
    body: "Regenerate, shorten, expand, or retarget a prompt and keep every version in your library.",
  },
  {
    icon: FileStack,
    title: "Template-driven starts",
    body: "Twelve ready-made templates for the prompts people write most, from PRDs to debugging and refactors.",
  },
  {
    icon: FolderKanban,
    title: "Organized by project",
    body: "Group saved prompts into projects, each with its own remembered facts that get pulled into every generation automatically.",
  },
];

export function Features() {
  return (
    <section id="features" className="border-b border-border py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
            Everything a good prompt needs
          </h2>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <RevealItem
              key={feature.title}
              className="group rounded-xl border border-transparent p-5 transition-colors duration-300 hover:border-border hover:bg-card"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                <feature.icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </span>
              <h3 className="mt-4 text-base font-semibold text-foreground">{feature.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {feature.body}
              </p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
