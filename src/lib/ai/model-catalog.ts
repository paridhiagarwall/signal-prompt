import { PROVIDERS, type ProviderId } from "@/lib/prompt-engine/providers";

export interface CatalogModel {
  id: string;
  label: string;
}

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const MODELS_PER_PROVIDER = 4;

interface OpenRouterModel {
  id: string;
  name: string;
  created?: number;
}

/**
 * Verified current snapshot (cross-checked against each provider's own docs
 * and OpenRouter's live catalog on 2026-10-25) — used only if the live fetch
 * below fails, so picking a target model never breaks just because an
 * external API had an outage.
 */
const FALLBACK_CATALOG: Record<ProviderId, CatalogModel[]> = {
  openai: [
    { id: "openai/gpt-6-astra", label: "GPT-6 Astra" },
    { id: "openai/gpt-6.1-sol", label: "GPT-6.1 Sol" },
    { id: "openai/gpt-6-luna", label: "GPT-6 Luna" },
  ],
  anthropic: [
    { id: "anthropic/claude-opus-5.5", label: "Claude Opus 5.5" },
    { id: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5" },
    { id: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5" },
    { id: "anthropic/claude-fable-5.1", label: "Claude Fable 5.1" },
  ],
  google: [
    { id: "google/gemini-4-argon", label: "Gemini 4 Argon" },
    { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash" },
    { id: "google/gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite" },
  ],
  meta: [
    { id: "meta/muse-wonder", label: "Muse Wonder" },
    { id: "meta/muse-spark-1.3", label: "Muse Spark 1.3" },
    { id: "meta/muse-spark-open", label: "Muse Spark Open" },
  ],
  mistralai: [
    { id: "mistralai/mistral-large-4-0", label: "Mistral Large 4" },
    { id: "mistralai/mistral-medium-3-5", label: "Mistral Medium 3.5" },
    { id: "mistralai/mistral-small-2603", label: "Mistral Small 4" },
  ],
  deepseek: [
    { id: "deepseek/deepseek-v4-pro-0813", label: "DeepSeek V4 Pro" },
    { id: "deepseek/deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash" },
  ],
  "x-ai": [
    { id: "x-ai/grok-4.7", label: "Grok 4.7" },
    { id: "x-ai/grok-4.6", label: "Grok 4.6" },
    { id: "x-ai/grok-4.5", label: "Grok 4.5" },
  ],
  qwen: [
    { id: "qwen/qwen3.8-max-prime", label: "Qwen3.8 Max Prime" },
    { id: "qwen/qwen3.8-flash", label: "Qwen3.8 Flash" },
  ],
  amazon: [
    { id: "amazon/nova-2-lite-v1", label: "Nova 2 Lite" },
    { id: "amazon/nova-pro-v1", label: "Nova Pro 1.0" },
  ],
  microsoft: [{ id: "microsoft/phi-4", label: "Phi 4" }],
};

const EXCLUDE_ID_PATTERN = /:batch$|:free$|guard|moderation|embed/i;

/** Strips the "Provider: " prefix OpenRouter puts on every display name — the
 * UI already groups by provider, so repeating it in every model label is noise. */
function cleanLabel(name: string, providerId: string): string {
  const prefix = `${providerId}: `;
  if (name.toLowerCase().startsWith(prefix.toLowerCase())) return name.slice(prefix.length);
  const colonIndex = name.indexOf(": ");
  return colonIndex === -1 ? name : name.slice(colonIndex + 2);
}

/**
 * Live-fetches the current model lineup for all 10 providers from
 * OpenRouter's public models endpoint (no API key required — it's a genuine
 * public GET). Falls back to FALLBACK_CATALOG on any network/parse failure,
 * so this never throws and the UI always has something to show.
 */
export async function fetchModelCatalog(): Promise<Record<ProviderId, CatalogModel[]>> {
  // Every e2e test that loads /app would otherwise make this app's server make
  // a real outbound call to OpenRouter — breaking the whole suite's offline,
  // deterministic-by-design guarantee (see playwright.config.ts's webServer
  // env, which already force-clears AI provider keys for the same reason).
  // Set only there, never in a real deployment.
  if (process.env.E2E_DISABLE_LIVE_MODEL_FETCH === "1") return FALLBACK_CATALOG;

  try {
    const res = await fetch(OPENROUTER_MODELS_URL, {
      // Revalidate every 6h — model lineups don't change minute to minute,
      // and this keeps every page load from re-fetching a 400+ entry catalog.
      next: { revalidate: 21_600 },
    });
    if (!res.ok) return FALLBACK_CATALOG;

    const body = (await res.json()) as { data?: OpenRouterModel[] };
    const models = body.data;
    if (!Array.isArray(models) || models.length === 0) return FALLBACK_CATALOG;

    const byProvider: Record<ProviderId, CatalogModel[]> = Object.fromEntries(
      PROVIDERS.map((p) => [p.id, [] as CatalogModel[]])
    ) as Record<ProviderId, CatalogModel[]>;
    const sortKey: Record<ProviderId, OpenRouterModel[]> = Object.fromEntries(
      PROVIDERS.map((p) => [p.id, [] as OpenRouterModel[]])
    ) as Record<ProviderId, OpenRouterModel[]>;

    for (const model of models) {
      if (typeof model.id !== "string" || EXCLUDE_ID_PATTERN.test(model.id)) continue;
      const slashIndex = model.id.indexOf("/");
      if (slashIndex === -1) continue;
      const providerId = model.id.slice(0, slashIndex) as ProviderId;
      if (!(providerId in sortKey)) continue;
      sortKey[providerId].push(model);
    }

    for (const providerId of Object.keys(sortKey) as ProviderId[]) {
      const top = sortKey[providerId]
        .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
        .slice(0, MODELS_PER_PROVIDER)
        .map((m) => ({ id: m.id, label: cleanLabel(m.name, providerId) }));
      byProvider[providerId] = top.length > 0 ? top : FALLBACK_CATALOG[providerId];
    }

    return byProvider;
  } catch {
    return FALLBACK_CATALOG;
  }
}
