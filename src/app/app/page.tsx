"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputPanel } from "@/components/app/input-panel";
import { ConfigPanel } from "@/components/app/config-panel";
import { OutputPanel } from "@/components/app/output-panel";
import { consumeRestorableDraftFlag, useWorkspaceStore } from "@/store/workspace-store";
import { getTemplate } from "@/lib/templates";
import { DEFAULT_PROMPT_CONFIG } from "@/lib/prompt-engine";
import { getSettings } from "@/lib/storage/settings";
import { usePlanStatus } from "@/lib/use-plan-status";

function WorkspaceInner() {
  const searchParams = useSearchParams();
  const loadTemplate = useWorkspaceStore((s) => s.loadTemplate);
  const updateConfig = useWorkspaceStore((s) => s.updateConfig);
  const generate = useWorkspaceStore((s) => s.generate);
  const isGenerating = useWorkspaceStore((s) => s.isGenerating);
  const objective = useWorkspaceStore((s) => s.objective);
  const sources = useWorkspaceStore((s) => s.sources);
  const lastNotice = useWorkspaceStore((s) => s.lastNotice);
  const clearNotice = useWorkspaceStore((s) => s.clearNotice);
  const clearBlocked = useWorkspaceStore((s) => s.clearBlocked);
  const draftHydrated = useWorkspaceStore((s) => s.draftHydrated);
  const appliedTemplate = useRef<string | null>(null);
  const { status: planStatus } = usePlanStatus();
  const planId = planStatus?.planId ?? null;

  useEffect(() => {
    // A `blocked` card is a snapshot of the last generate() attempt, not a
    // live view of plan state — it can go stale if the user upgrades on
    // /app/billing and navigates back here without generating again. Once
    // this mount's own plan-status fetch resolves, drop any leftover
    // blocked card so it doesn't claim to still apply to the current plan.
    if (!planStatus) return;
    clearBlocked();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planStatus]);

  useEffect(() => {
    if (!lastNotice) return;
    if (lastNotice.type === "error") toast.error(lastNotice.message);
    else toast.info(lastNotice.message);
    clearNotice();
  }, [lastNotice, clearNotice]);

  useEffect(() => {
    // Gated on draftHydrated, not run unconditionally on mount — hydration
    // depends on an async auth check that may not have resolved yet when
    // this component first mounts (see workspace-store.ts's hydrateForUser).
    if (!draftHydrated) return;
    if (consumeRestorableDraftFlag()) {
      toast.info("Restored your unsaved draft.");
    }
  }, [draftHydrated]);

  // Apply saved /settings defaults the first time this workspace mounts in a
  // pristine state, without clobbering a session the user is already mid-edit on.
  useEffect(() => {
    const state = useWorkspaceStore.getState();
    const isPristine =
      !state.result &&
      state.sources.length === 0 &&
      !state.objective &&
      state.config.targetModel === DEFAULT_PROMPT_CONFIG.targetModel &&
      state.config.category === DEFAULT_PROMPT_CONFIG.category &&
      state.config.detail === DEFAULT_PROMPT_CONFIG.detail;
    if (!isPristine) return;
    const settings = getSettings();
    updateConfig({
      targetModel: settings.defaultTargetModel,
      category: settings.defaultCategory,
      detail: settings.defaultDetail,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const templateId = searchParams.get("template");
    if (!templateId || appliedTemplate.current === templateId) return;
    const template = getTemplate(templateId);
    if (!template) return;
    // Mirrors the lock shown in TemplatesBrowser — a direct ?template= link
    // shouldn't bypass it. Not a security boundary (templates are just
    // canned starter text, no AI call happens from loading one), so this is
    // a product-consistency check, not a cost/content gate.
    if (template.tier === "pro" && planId === "free") {
      toast.error("This template is available on Pro and Ultimate.");
      appliedTemplate.current = templateId;
      return;
    }
    loadTemplate(template);
    appliedTemplate.current = templateId;
  }, [searchParams, loadTemplate, planId]);

  const canGenerate = objective.trim().length > 0 || sources.length > 0;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 lg:py-10 2xl:max-w-[90rem]">
      <div className="mb-8">
        <h1 className="font-heading text-2xl text-foreground sm:text-3xl">New prompt</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Add context, pick a target model, and generate.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <StepLabel step={1} title="Add context" />
          <div className="mt-4">
            <InputPanel />
          </div>

          <div className="my-6 border-t border-border" />

          <StepLabel step={2} title="Configure" />
          <div className="mt-4">
            <ConfigPanel />
          </div>

          <div className="mt-6 flex flex-col gap-2 border-t border-border pt-6">
            <Button
              size="lg"
              onClick={() => generate()}
              disabled={!canGenerate || isGenerating}
              className="w-full gap-2"
            >
              <Sparkles className="h-4 w-4" />
              {isGenerating ? "Generating…" : "Generate prompt"}
            </Button>
            {!canGenerate && (
              <p className="text-center text-xs text-muted-foreground">
                Write an objective or add a source to enable generation.
              </p>
            )}
          </div>
        </div>

        <div className="lg:sticky lg:top-8">
          <OutputPanel />
        </div>
      </div>
    </div>
  );
}

function StepLabel({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">
        {step}
      </span>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={null}>
      <WorkspaceInner />
    </Suspense>
  );
}
