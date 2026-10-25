/**
 * The 10 LLM providers SignalPrompt can target, by current real-world market
 * presence. Each `id` matches the provider's own prefix in OpenRouter's public
 * models catalog (https://openrouter.ai/api/v1/models — no API key needed),
 * which is what src/lib/ai/model-catalog.ts fetches to populate the specific
 * model list under each provider. This file has no network dependency — it's
 * the fixed, pure part (provider identity + prompt-adaptation style), safe to
 * import from client or server code.
 */
export const PROVIDERS = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google" },
  { id: "meta", label: "Meta" },
  { id: "mistralai", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "x-ai", label: "xAI" },
  { id: "qwen", label: "Alibaba (Qwen)" },
  { id: "amazon", label: "Amazon" },
  { id: "microsoft", label: "Microsoft" },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]["id"];

export const PROVIDER_LABELS: Record<ProviderId, string> = Object.fromEntries(
  PROVIDERS.map((p) => [p.id, p.label])
) as Record<ProviderId, string>;

function humanizeSlug(slug: string): string {
  return slug
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Target-model values are stored as "<providerId>/<modelSlug>" (OpenRouter's own
 * id format, e.g. "anthropic/claude-sonnet-5.5") — no live lookup needed to
 * display one. Also tolerates pre-this-feature saved values (plain strings like
 * "claude" or "claude-code" with no "/"), which fall back to a best-effort
 * humanized label instead of crashing on an unrecognized id.
 */
export function formatTargetModel(id: string): { provider: string; model: string } {
  const slashIndex = id.indexOf("/");
  if (slashIndex === -1) {
    const label = humanizeSlug(id);
    return { provider: label, model: label };
  }
  const providerId = id.slice(0, slashIndex);
  const modelSlug = id.slice(slashIndex + 1);
  const provider = PROVIDER_LABELS[providerId as ProviderId] ?? humanizeSlug(providerId);
  return { provider, model: humanizeSlug(modelSlug) };
}

/** Short "Provider — Model" label for compact UI (badges, headers). */
export function formatTargetModelShort(id: string): string {
  const { provider, model } = formatTargetModel(id);
  return provider === model ? provider : `${provider} — ${model}`;
}

export function providerIdOf(targetModel: string): ProviderId | null {
  const slashIndex = targetModel.indexOf("/");
  if (slashIndex === -1) return null;
  const providerId = targetModel.slice(0, slashIndex);
  return PROVIDERS.some((p) => p.id === providerId) ? (providerId as ProviderId) : null;
}
