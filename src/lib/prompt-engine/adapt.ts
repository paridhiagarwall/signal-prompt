import { providerIdOf, type ProviderId } from "./providers";

export interface TargetAdaptation {
  /** One line appended after the Role section, framing how the model should work. */
  framingNote: string;
  /** One line appended at the end of the prompt. */
  closingNote: string;
  outputFormatHint: string;
}

/**
 * Adaptation is scoped per PROVIDER, not per specific model — a Claude Opus
 * prompt and a Claude Haiku prompt want the same Anthropic-style framing,
 * just at a different capability tier, so there's no need for ~40 near-
 * duplicate entries (one per model in the live catalog).
 */
export const TARGET_ADAPTATIONS: Record<ProviderId, TargetAdaptation> = {
  anthropic: {
    framingNote:
      "Work from the context and constraints below. Ask only if something blocks the task; otherwise make a reasonable, stated assumption and continue.",
    closingNote:
      "Keep responses direct and structured. Flag any assumption you had to make.",
    outputFormatHint: "clear prose with structured sections where useful",
  },
  openai: {
    framingNote:
      "Treat the sections below as separate inputs: context, goals, constraints, and the required response format. Do not merge them.",
    closingNote: "Respond using the exact output format requested below.",
    outputFormatHint: "a response that matches the requested format exactly",
  },
  google: {
    framingNote:
      "Use the full context below rather than summarizing it away — work through it in order before producing the final response.",
    closingNote: "Ground the response in the provided context; note anything it doesn't cover.",
    outputFormatHint: "a well-structured response that references the supplied context directly",
  },
  meta: {
    framingNote:
      "Follow the instructions literally and in order. Keep structure simple and avoid implied steps.",
    closingNote: "Use the plainest output format that satisfies the request.",
    outputFormatHint: "a simple, explicitly structured response",
  },
  mistralai: {
    framingNote:
      "Keep instructions concise and explicit — state the task directly without extra framing or examples.",
    closingNote: "Keep the response focused; avoid unnecessary preamble.",
    outputFormatHint: "a concise, directly structured response",
  },
  deepseek: {
    framingNote:
      "This task may benefit from working through it step by step before producing the final answer, especially for anything with multiple interacting requirements.",
    closingNote: "Show the key reasoning steps that led to non-obvious decisions.",
    outputFormatHint: "a structured response with reasoning made explicit where it matters",
  },
  "x-ai": {
    framingNote:
      "Respond directly and conversationally — state the task plainly and avoid unnecessary hedging.",
    closingNote: "Keep the tone direct; flag anything the request leaves ambiguous.",
    outputFormatHint: "a direct, clearly structured response",
  },
  qwen: {
    framingNote:
      "Follow the instructions explicitly. If any source material is in a language other than the response language, handle it natively rather than translating first.",
    closingNote: "Keep the response explicitly structured and self-contained.",
    outputFormatHint: "a clearly structured, self-contained response",
  },
  amazon: {
    framingNote:
      "Keep instructions compact and avoid unnecessary repetition — this targets a fast, cost-efficient model.",
    closingNote: "Keep the response concise and cost-efficient.",
    outputFormatHint: "a compact, self-contained response",
  },
  microsoft: {
    framingNote:
      "This targets a small, efficient model with a limited context window — keep instructions compact and avoid unnecessary repetition.",
    closingNote: "Keep the response within a reasonable length for a small model's context window.",
    outputFormatHint: "a compact, self-contained response",
  },
};

const DEFAULT_ADAPTATION: TargetAdaptation = {
  framingNote: "Adapt the instructions below to the target assistant's capabilities.",
  closingNote: "Note any part of this prompt that your target model cannot fulfill.",
  outputFormatHint: "a well-structured response appropriate to the target model",
};

/** Falls back to a generic adaptation for an unrecognized id — covers both a
 * genuinely unknown provider and pre-this-feature saved values with no
 * "provider/model" shape (e.g. the old flat "claude" / "chatgpt" strings). */
export function getAdaptation(targetModel: string): TargetAdaptation {
  const providerId = providerIdOf(targetModel);
  return providerId ? TARGET_ADAPTATIONS[providerId] : DEFAULT_ADAPTATION;
}
