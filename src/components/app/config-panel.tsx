"use client";

import { useState } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DETAIL_LEVELS,
  DETAIL_LEVEL_DESCRIPTIONS,
  DETAIL_LEVEL_LABELS,
  FREE_CATEGORY_IDS,
  PROMPT_CATEGORY_GROUPS,
  PROMPT_CATEGORY_LABELS,
  getAdaptation,
} from "@/lib/prompt-engine";
import { useWorkspaceStore } from "@/store/workspace-store";
import { cn } from "@/lib/utils";
import { ProviderModelPicker } from "./provider-model-picker";
import { usePlanStatus } from "@/lib/use-plan-status";

export function ConfigPanel() {
  const config = useWorkspaceStore((s) => s.config);
  const updateConfig = useWorkspaceStore((s) => s.updateConfig);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const { status: planStatus } = usePlanStatus();

  const locksCategories = planStatus?.planId === "free";

  return (
    <div className="@container space-y-5">
      <div className="grid gap-4 @min-[480px]:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Target model</Label>
          <ProviderModelPicker
            value={config.targetModel}
            onChange={(v) => updateConfig({ targetModel: v })}
          />
          <p className="text-xs text-muted-foreground">
            {getAdaptation(config.targetModel).framingNote}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <Select
            value={config.category}
            onValueChange={(v) => updateConfig({ category: v as typeof config.category })}
          >
            <SelectTrigger id="category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROMPT_CATEGORY_GROUPS.map((group) => (
                <SelectGroup key={group.label}>
                  <SelectLabel>{group.label}</SelectLabel>
                  {group.categories.map((category) => {
                    const locked = locksCategories && !FREE_CATEGORY_IDS.includes(category);
                    return (
                      <SelectItem key={category} value={category} disabled={locked}>
                        <span className="flex items-center gap-1.5">
                          {PROMPT_CATEGORY_LABELS[category]}
                          {locked && <Lock className="h-3 w-3 text-muted-foreground" />}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="output-detail">Output detail</Label>
          <Select
            value={config.detail}
            onValueChange={(v) => updateConfig({ detail: v as typeof config.detail })}
          >
            <SelectTrigger id="output-detail" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DETAIL_LEVELS.map((detail) => (
                <SelectItem key={detail} value={detail}>
                  {DETAIL_LEVEL_LABELS[detail]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">{DETAIL_LEVEL_DESCRIPTIONS[config.detail]}</p>
        </div>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          aria-expanded={advancedOpen}
          className="flex items-center gap-1.5 py-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Advanced controls
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", advancedOpen && "rotate-180")}
          />
        </button>

        {advancedOpen && (
          <div className="mt-4 space-y-5 rounded-xl border border-border bg-stone/40 p-4">
            <div className="grid gap-4 @min-[480px]:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="audience">Intended audience</Label>
                <Input
                  id="audience"
                  placeholder="e.g. backend engineers"
                  value={config.audience ?? ""}
                  onChange={(e) => updateConfig({ audience: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tone">Tone & style</Label>
                <Input
                  id="tone"
                  placeholder="e.g. direct, no jargon"
                  value={config.tone ?? ""}
                  onChange={(e) => updateConfig({ tone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="stack">Technical stack</Label>
                <Input
                  id="stack"
                  placeholder="e.g. Next.js, Postgres"
                  value={config.stack ?? ""}
                  onChange={(e) => updateConfig({ stack: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="outputFormat">Output format</Label>
              <Input
                id="outputFormat"
                placeholder="e.g. markdown with numbered steps"
                value={config.outputFormat ?? ""}
                onChange={(e) => updateConfig({ outputFormat: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="constraints">Constraints & non-negotiables</Label>
              <Textarea
                id="constraints"
                placeholder="One per line — e.g. must not use any paid APIs"
                value={config.constraints ?? ""}
                onChange={(e) => updateConfig({ constraints: e.target.value })}
                className="min-h-16"
              />
            </div>

            <div className="grid gap-3 @min-[640px]:grid-cols-3">
              <ToggleRow
                label="Include edge cases"
                checked={config.includeEdgeCases}
                onChange={(v) => updateConfig({ includeEdgeCases: v })}
              />
              <ToggleRow
                label="Include acceptance criteria"
                checked={config.includeAcceptanceCriteria}
                onChange={(v) => updateConfig({ includeAcceptanceCriteria: v })}
              />
              <ToggleRow
                label="Include implementation plan"
                checked={config.includeImplementationPlan}
                onChange={(v) => updateConfig({ includeImplementationPlan: v })}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
      <span className="text-sm text-foreground">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
