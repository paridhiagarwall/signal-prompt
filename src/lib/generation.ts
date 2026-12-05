/**
 * Single call site the UI uses to generate a prompt. Tries the configured AI
 * provider (via a server action — the API key never reaches the client);
 * falls back to the deterministic demo-mode engine whenever the provider isn't
 * configured, errors, times out, or returns something unusable. The caller gets
 * told which happened so it can surface real feedback instead of silently
 * swapping modes.
 */
import { generatePromptDemo, type GeneratedPrompt, type InputSource, type PromptConfig } from "@/lib/prompt-engine";
import { generateWithProviderAction } from "@/lib/ai/generate-action";
import { TRIAL_ENDED_MESSAGE } from "@/lib/plans";

export interface GenerationNotice {
  type: "error" | "info";
  message: string;
}

export interface BlockedState {
  reason: "trial_expired" | "quota_exceeded" | "too_many_sources" | "category_locked";
  message: string;
}

/** Either a result (real or demo-mode) was produced, or the plan's limit was
 * hit and nothing was generated at all — demo mode is a free fallback for
 * provider failures, not a way around a limit meant to actually ration cost. */
export type GenerationRunResult =
  | { blocked: false; result: GeneratedPrompt; notice: GenerationNotice | null }
  | ({ blocked: true } & BlockedState);

const USER_FACING_MESSAGE: Record<string, string> = {
  auth: "The AI provider rejected its credentials.",
  rate_limited: "The AI provider's rate limit was hit.",
  timeout: "The AI provider took too long to respond.",
  network: "Couldn't reach the AI provider.",
  invalid_response: "The AI provider returned something unusable.",
  unknown: "AI generation failed unexpectedly.",
  trial_expired: TRIAL_ENDED_MESSAGE,
  quota_exceeded: "You've used all of this period's AI generations on your plan.",
  too_many_sources: "Your plan's source limit is lower than the number of sources attached — remove some, or upgrade for more.",
  category_locked: "This category is available on Pro and Ultimate — pick a Free category, or upgrade.",
};

export interface GenerateOptions {
  objective: string;
  sources: InputSource[];
  config: PromptConfig;
}

export async function generatePrompt(options: GenerateOptions): Promise<GenerationRunResult> {
  const outcome = await generateWithProviderAction(options);

  if (outcome.ok) {
    const { usedOwnKey, costUsd } = outcome.usage;
    const message = usedOwnKey
      ? "Generated using your own API key."
      : costUsd != null
        ? `Generated using the shared key — cost: $${costUsd.toFixed(4)}.`
        : "Generated using the shared key.";
    return { blocked: false, result: outcome.prompt, notice: { type: "info", message } };
  }

  if (
    outcome.kind === "trial_expired" ||
    outcome.kind === "quota_exceeded" ||
    outcome.kind === "too_many_sources" ||
    outcome.kind === "category_locked"
  ) {
    return { blocked: true, reason: outcome.kind, message: USER_FACING_MESSAGE[outcome.kind] };
  }

  const fallback = generatePromptDemo(options);

  if (outcome.kind === "not_configured") {
    // Expected default state, not a failure — the "Demo mode" badge already says so.
    return { blocked: false, result: fallback, notice: null };
  }

  const reason = USER_FACING_MESSAGE[outcome.kind] ?? USER_FACING_MESSAGE.unknown;
  return {
    blocked: false,
    result: fallback,
    notice: { type: "error", message: `${reason} Showing a demo-mode prompt instead.` },
  };
}
