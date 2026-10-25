"use client";

import { Mic, FileText, Image as ImageIcon, FileUp, Hash, MessageSquareQuote } from "lucide-react";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

const INPUTS = [
  { icon: Mic, label: "Voice notes", hint: "Recordings & transcripts" },
  { icon: MessageSquareQuote, label: "Meeting minutes", hint: "MoM, call notes" },
  { icon: ImageIcon, label: "Screenshots", hint: "Visual references" },
  { icon: FileUp, label: "Documents", hint: "PDFs & text files" },
  { icon: Hash, label: "Keywords", hint: "Rough, incomplete ideas" },
  { icon: FileText, label: "Existing prompts", hint: "Prompts to improve" },
];

export function SupportedInputs() {
  return (
    <section className="border-b border-border bg-stone/40 py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="max-w-xl">
          <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
            Start with whatever you already have
          </h2>
          <p className="mt-3 text-muted-foreground">
            Combine multiple sources in one request, and SignalPrompt reconciles them for you.
          </p>
        </Reveal>

        <RevealGroup className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {INPUTS.map((input) => (
            <RevealItem
              key={input.label}
              className="flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-4"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <input.icon className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">{input.label}</p>
                <p className="text-xs text-muted-foreground">{input.hint}</p>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
