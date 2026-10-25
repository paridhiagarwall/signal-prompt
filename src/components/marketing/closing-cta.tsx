"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";

export function ClosingCta() {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  return (
    <section className="py-20">
      <div className="mx-auto max-w-4xl px-5 lg:max-w-5xl 2xl:max-w-6xl">
        <div className="rounded-3xl border border-border bg-foreground px-8 py-14 text-center text-background sm:px-16">
          <h2 className="font-heading text-3xl sm:text-4xl">
            Stop writing prompts from scratch.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-background/70">
            Bring whatever you already have, and SignalPrompt turns it into something
            your AI tool can actually use.
          </p>
          <Button size="lg" asChild className="mt-8 gap-2 bg-background text-foreground hover:bg-background/90">
            <Link href={signedIn ? "/app" : "/signup?next=%2Fapp"}>
              Turn your idea into a prompt
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
