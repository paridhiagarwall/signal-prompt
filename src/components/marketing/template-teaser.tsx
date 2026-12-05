"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TEMPLATES } from "@/lib/templates";
import { PROMPT_CATEGORY_LABELS } from "@/lib/prompt-engine";
import { useAuth } from "@/components/auth/auth-provider";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";

export function TemplateTeaser() {
  const featured = TEMPLATES.slice(0, 4);
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  return (
    <section className="border-b border-border py-20">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
              Start from a template
            </h2>
            <p className="mt-3 text-muted-foreground">
              Twelve ready-made starting points for the prompts people write most.
            </p>
          </div>
          <Button variant="outline" asChild className="gap-2">
            <Link href="/templates">
              Browse all templates
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </Reveal>

        <RevealGroup className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((template) => (
            <RevealItem key={template.id}>
              <div className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50">
                <Badge variant="outline" className="w-fit text-[10px]">
                  {PROMPT_CATEGORY_LABELS[template.category]}
                </Badge>
                <Link href={`/templates/${template.id}`} className="mt-3 block">
                  <h3 className="text-base font-semibold text-foreground hover:text-primary">
                    {template.title}
                  </h3>
                </Link>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {template.description}
                </p>
                <Link
                  href={
                    signedIn
                      ? `/app?template=${template.id}`
                      : `/signup?next=${encodeURIComponent(`/app?template=${template.id}`)}`
                  }
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                >
                  Use template
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
