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

export interface GenerationNotice {
  type: "error" | "info";
  message: string;
}

export interface GenerationRunResult {
  result: GeneratedPrompt;
  notice: GenerationNotice | null;
}

const USER_FACING_MESSAGE: Record<string, string> = {
  auth: "The AI provider rejected its credentials.",
  rate_limited: "The AI provider's rate limit was hit.",
  timeout: "The AI provider took too long to respond.",
  network: "Couldn't reach the AI provider.",
  invalid_response: "The AI provider returned something unusable.",
  unknown: "AI generation failed unexpectedly.",
  trial_expired: "Your free trial has ended — upgrade to keep generating with AI.",
  quota_exceeded: "You've used all of this period's AI generations on your plan.",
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
    return { result: outcome.prompt, notice: { type: "info", message } };
  }

  const fallback = generatePromptDemo(options);

  if (outcome.kind === "not_configured") {
    // Expected default state, not a failure — the "Demo mode" badge already says so.
    return { result: fallback, notice: null };
  }

  const reason = USER_FACING_MESSAGE[outcome.kind] ?? USER_FACING_MESSAGE.unknown;
  return {
    result: fallback,
    notice: { type: "error", message: `${reason} Showing a demo-mode prompt instead.` },
  };
}
