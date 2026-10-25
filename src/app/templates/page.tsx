"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TEMPLATES } from "@/lib/templates";
import { PROMPT_CATEGORIES, PROMPT_CATEGORY_LABELS, PROVIDER_LABELS, type PromptCategory } from "@/lib/prompt-engine";
import { useAuth } from "@/components/auth/auth-provider";

export default function TemplatesPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  const filtered = useMemo(() => {
    return TEMPLATES.filter((t) => {
      const matchesQuery =
        t.title.toLowerCase().includes(query.toLowerCase()) ||
        t.description.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = category === "all" || t.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [query, category]);

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 pt-16">
          <h1 className="font-heading text-4xl text-foreground sm:text-5xl">Templates</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Ready-made starting points. Pick one and SignalPrompt pre-fills the
            workspace with editable instructions.
          </p>
        </div>

        <div className="mx-auto max-w-6xl px-5 pt-8">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates…"
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={(v) => setCategory(v as PromptCategory | "all")}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {PROMPT_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {PROMPT_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mt-8 grid gap-5 pb-20 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((template) => (
              <div
                key={template.id}
                className="flex flex-col rounded-xl border border-border bg-card p-5 transition-colors duration-300 hover:border-primary/50"
              >
                <Badge variant="outline" className="w-fit text-[10px]">
                  {PROMPT_CATEGORY_LABELS[template.category]}
                </Badge>
                <h3 className="mt-3 text-base font-semibold text-foreground">
                  {template.title}
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{template.description}</p>
                <p className="mt-3 rounded-lg bg-stone/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  {template.preview}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {template.supportedModels.map((providerId) => (
                    <Badge key={providerId} variant="outline" className="text-[10px]">
                      {PROVIDER_LABELS[providerId]}
                    </Badge>
                  ))}
                </div>
                <Link
                  href={
                    signedIn
                      ? `/app?template=${template.id}`
                      : `/signup?next=${encodeURIComponent(`/app?template=${template.id}`)}`
                  }
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                >
                  Use template
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="col-span-full py-16 text-center text-sm text-muted-foreground">
                No templates match your search.
              </p>
            )}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
