"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TEMPLATES } from "@/lib/templates";
import { PROMPT_CATEGORY_GROUPS, PROMPT_CATEGORY_LABELS, PROVIDER_LABELS, type PromptCategory } from "@/lib/prompt-engine";
import { usePlanStatus } from "@/lib/use-plan-status";

/** Shared by the public marketing page (/templates) and the signed-in
 * workspace page (/app/templates) — only the "Use template" destination
 * differs, since a signed-in visit never needs the signup detour. */
export function TemplatesBrowser({ getTemplateHref }: { getTemplateHref: (templateId: string) => string }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const { status: planStatus } = usePlanStatus();

  // Only a signed-in Free-trial user is actually locked out — an
  // unauthenticated visitor on the public /templates page isn't signed in
  // yet at all, so there's no plan to restrict against; they'll hit the real
  // gate (see /app/page.tsx) only after signing up and landing on Free.
  const locksTemplates = planStatus?.planId === "free";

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
            {PROMPT_CATEGORY_GROUPS.map((group) => (
              <SelectGroup key={group.label}>
                <SelectLabel>{group.label}</SelectLabel>
                {group.categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {PROMPT_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-8 grid gap-5 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((template) => {
          const locked = locksTemplates && template.tier === "pro";
          return (
            <div
              key={template.id}
              className={`flex flex-col rounded-xl border border-border bg-card p-5 transition-colors duration-300 ${locked ? "opacity-70" : "hover:border-primary/50"}`}
            >
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="w-fit text-[10px]">
                  {PROMPT_CATEGORY_LABELS[template.category]}
                </Badge>
                {template.tier === "pro" && (
                  <Badge className="w-fit gap-1 bg-accent text-[10px] text-accent-foreground">
                    <Lock className="h-2.5 w-2.5" />
                    Pro
                  </Badge>
                )}
              </div>
              <Link href={`/templates/${template.id}`} className="mt-3 block w-fit">
                <h3 className="text-base font-semibold text-foreground hover:text-primary">{template.title}</h3>
              </Link>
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
              {locked ? (
                <span
                  className="mt-4 inline-flex cursor-not-allowed items-center gap-1.5 text-sm font-medium text-muted-foreground"
                  title="Available on Pro and Ultimate"
                >
                  Use template
                  <Lock className="h-3.5 w-3.5" />
                </span>
              ) : (
                <Link
                  href={getTemplateHref(template.id)}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                >
                  Use template
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-full py-16 text-center text-sm text-muted-foreground">
            No templates match your search.
          </p>
        )}
      </div>
    </>
  );
}
