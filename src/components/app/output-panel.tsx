"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Copy,
  Download,
  RefreshCcw,
  Save,
  Sparkles,
  Minus,
  Plus,
  AlertTriangle,
  Wand2,
  ChevronDown,
  Cloud,
  HardDrive,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DETAIL_LEVELS, PROMPT_CATEGORY_LABELS, type DetailLevel } from "@/lib/prompt-engine";
import type { BlockedState } from "@/lib/generation";

// `blocked` covers both quota exhaustion and plan feature gates (too many
// sources, a locked category) — these aren't the same situation, so the
// title must say which one applies instead of always claiming "Plan limit
// reached" (that line was misleading a Free user who tripped a feature
// gate without having touched their generation quota at all).
const BLOCKED_TITLE: Record<BlockedState["reason"], string> = {
  trial_expired: "Trial ended",
  quota_exceeded: "Plan limit reached",
  too_many_sources: "Too many sources",
  category_locked: "Category locked",
};
import { useWorkspaceStore } from "@/store/workspace-store";
import { useAuth } from "@/components/auth/auth-provider";
import { getPrompt, savePrompt } from "@/lib/prompt-library";
import { ProviderModelPicker } from "./provider-model-picker";

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function OutputPanel() {
  const result = useWorkspaceStore((s) => s.result);
  const blocked = useWorkspaceStore((s) => s.blocked);
  const generate = useWorkspaceStore((s) => s.generate);
  const isGenerating = useWorkspaceStore((s) => s.isGenerating);
  const updateConfig = useWorkspaceStore((s) => s.updateConfig);
  const updateResultMarkdown = useWorkspaceStore((s) => s.updateResultMarkdown);
  const config = useWorkspaceStore((s) => s.config);
  const clearDraft = useWorkspaceStore((s) => s.clearDraft);
  const { user } = useAuth();
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // When a result is freshly loaded (e.g. reopened from My prompts), check whether
  // it already matches what's in storage so the Save button doesn't falsely offer
  // to re-save unchanged content.
  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    getPrompt(user, result.id).then(({ data: stored }) => {
      if (cancelled) return;
      setSavedSnapshot(stored && stored.markdown === result.markdown ? stored.markdown : null);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.id, user]);

  if (!result) {
    if (blocked) {
      return (
        <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-destructive/40 bg-destructive/5 px-6 py-16 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
            <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <p className="text-sm font-medium text-foreground">{BLOCKED_TITLE[blocked.reason]}</p>
          <p className="max-w-xs text-sm text-muted-foreground">{blocked.message}</p>
          <Button asChild size="sm" className="mt-1">
            <Link href="/app/billing">Upgrade plan</Link>
          </Button>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <Sparkles className="h-5 w-5" strokeWidth={1.5} />
        </span>
        <p className="text-sm font-medium text-foreground">No prompt yet</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Add context on the left and generate your first structured prompt.
        </p>
      </div>
    );
  }

  const isSaved = savedSnapshot !== null && savedSnapshot === result.markdown;

  function shiftDetail(direction: 1 | -1) {
    const idx = DETAIL_LEVELS.indexOf(config.detail);
    const next = DETAIL_LEVELS[Math.min(Math.max(idx + direction, 0), DETAIL_LEVELS.length - 1)] as DetailLevel;
    updateConfig({ detail: next });
    generate();
  }

  function improvePrompt() {
    const idx = DETAIL_LEVELS.indexOf(config.detail);
    const next = DETAIL_LEVELS[Math.min(idx + 1, DETAIL_LEVELS.length - 1)] as DetailLevel;
    updateConfig({
      detail: next,
      includeEdgeCases: true,
      includeAcceptanceCriteria: true,
    });
    generate();
  }

  function changeTargetModel(model: string) {
    updateConfig({ targetModel: model });
    generate();
  }

  return (
    <div className="flex h-full flex-col gap-3">
      {blocked && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-2.5 text-sm">
          <span className="flex items-center gap-2 text-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
            {blocked.message} Showing the prompt from your last successful generation instead.
          </span>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link href="/app/billing">Upgrade</Link>
          </Button>
        </div>
      )}
      <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
          <ProviderModelPicker
            value={result.targetModel}
            onChange={changeTargetModel}
            disabled={isGenerating}
            compact
          />
          <Badge variant="outline">{PROMPT_CATEGORY_LABELS[result.category]}</Badge>
          {result.mode === "configured" ? (
            <Badge className="bg-teal/15 text-teal-text hover:bg-teal/15">AI-generated</Badge>
          ) : (
            <Badge className="bg-accent text-accent-foreground hover:bg-accent">
              Demo mode — generated locally
            </Badge>
          )}
          {result.sourceRefs.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {result.sourceRefs.length} source{result.sourceRefs.length === 1 ? "" : "s"} used
            </span>
          )}
        </div>

        {result.warnings.length > 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-chart-3/40 bg-chart-3/10 px-3 py-2.5 text-xs text-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chart-3" />
            <ul className="space-y-1">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4 flex-1">
          <Textarea
            value={result.markdown}
            onChange={(e) => updateResultMarkdown(e.target.value)}
            className="min-h-[420px] font-mono text-[13px] leading-relaxed"
            aria-label="Generated prompt, editable"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(result.markdown);
              toast.success("Prompt copied.");
            }}
            className="gap-1.5"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1.5">
                <Download className="h-3.5 w-3.5" />
                Export
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() => downloadFile(`${result.title.slice(0, 40)}.md`, result.markdown, "text/markdown")}
              >
                Markdown (.md)
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => downloadFile(`${result.title.slice(0, 40)}.txt`, result.markdown, "text/plain")}
              >
                Plain text (.txt)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
            {user ? <Cloud className="h-3.5 w-3.5" /> : <HardDrive className="h-3.5 w-3.5" />}
            {user ? "Cloud" : "Local only"}
          </span>
          <Button
            size="sm"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const { error } = await savePrompt(user, result);
              setSaving(false);
              if (error) {
                toast.error(`Couldn't save: ${error}`);
                return;
              }
              setSavedSnapshot(result.markdown);
              // Now safely in the real library — the local unsaved-work
              // safety net no longer applies.
              clearDraft();
              toast.success(user ? "Saved to your account." : "Saved to My prompts.");
            }}
            className="gap-1.5"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving…" : isSaved ? "Saved" : "Save prompt"}
          </Button>
        </div>

        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Refine</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => generate()} disabled={isGenerating} className="gap-1.5">
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCcw className="h-3.5 w-3.5" />
              )}
              Regenerate
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => shiftDetail(-1)}
              disabled={isGenerating || config.detail === "concise"}
              className="gap-1.5"
            >
              <Minus className="h-3.5 w-3.5" />
              Make shorter
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => shiftDetail(1)}
              disabled={isGenerating || config.detail === "comprehensive"}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Make more detailed
            </Button>
            <Button size="sm" variant="outline" onClick={improvePrompt} disabled={isGenerating} className="gap-1.5">
              <Wand2 className="h-3.5 w-3.5" />
              Improve prompt
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
