"use client";

import { FolderInput, SlidersHorizontal, Wand2 } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const STEPS = [
  {
    icon: FolderInput,
    title: "Bring your context",
    body: "Drop in a voice note, meeting transcript, screenshot, document, or just a few rough keywords. Mix as many as you need.",
  },
  {
    icon: SlidersHorizontal,
    title: "Choose your AI tool",
    body: "Pick a target model and a category. SignalPrompt adapts structure and language to how that model actually works best.",
  },
  {
    icon: Wand2,
    title: "Generate, refine, and use",
    body: "Get a structured, editable prompt in seconds. Tighten it, make it more detailed, or switch targets without starting over.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="border-b border-border py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">How it works</h2>
          <p className="mt-3 text-muted-foreground">
            Three steps between a messy idea and a prompt that actually gets you what you need.
          </p>
        </Reveal>

        <RevealGroup className="mt-12 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <RevealItem key={step.title} className="relative">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <step.icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-5 font-mono text-xs text-muted-foreground">
                Step {i + 1}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
