"use client";

import { useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useModelCatalog } from "@/lib/use-model-catalog";
import { providerIdOf } from "@/lib/prompt-engine";

/**
 * Two cascading selects — provider, then that provider's current models —
 * backed by the live catalog from /api/models. Shared by config-panel.tsx,
 * output-panel.tsx, and settings' defaults so the three stay in sync.
 */
export function ProviderModelPicker({
  value,
  onChange,
  disabled,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** output-panel.tsx's small rounded-pill controls vs. the full-size default. */
  compact?: boolean;
}) {
  const { providers, loading } = useModelCatalog();

  const currentProviderId = providerIdOf(value);
  const selectedProvider =
    providers.find((p) => p.id === currentProviderId) ?? providers[0];

  // If the stored value's provider isn't in the live catalog (unset, or a
  // pre-this-feature legacy value), snap to the first real provider's first
  // model as soon as the catalog loads, so the selects are never empty/stuck.
  useEffect(() => {
    if (loading || providers.length === 0) return;
    if (selectedProvider && selectedProvider.models.some((m) => m.id === value)) return;
    const first = providers[0];
    if (first?.models[0]) onChange(first.models[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, providers]);

  function handleProviderChange(providerId: string) {
    const provider = providers.find((p) => p.id === providerId);
    if (provider?.models[0]) onChange(provider.models[0].id);
  }

  const triggerClass = compact
    ? "h-7 w-auto gap-1.5 rounded-full border-border bg-transparent px-2.5 text-xs"
    : "w-full";
  const triggerSize = compact ? "sm" : "default";
  // config-panel.tsx's full picker and output-panel.tsx's compact one are both
  // mounted on /app at once (once a result exists) — distinct labels keep
  // getByLabel() unambiguous instead of resolving to two elements.
  const providerLabel = compact ? "Change target provider" : "Target provider";
  const modelLabel = compact ? "Change target model" : "Target model";

  return (
    <div className={compact ? "flex items-center gap-1.5" : "space-y-2"}>
      <Select
        value={selectedProvider?.id}
        onValueChange={handleProviderChange}
        disabled={disabled || loading}
      >
        <SelectTrigger size={triggerSize} className={triggerClass} aria-label={providerLabel}>
          <SelectValue placeholder={loading ? "Loading…" : "Select provider"} />
        </SelectTrigger>
        <SelectContent>
          {providers.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={value} onValueChange={onChange} disabled={disabled || loading}>
        <SelectTrigger size={triggerSize} className={triggerClass} aria-label={modelLabel}>
          <SelectValue placeholder={loading ? "Loading…" : "Select model"} />
        </SelectTrigger>
        <SelectContent>
          {(selectedProvider?.models ?? []).map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
