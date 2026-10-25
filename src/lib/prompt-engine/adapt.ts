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
      "Use the context and rules below. If something blocks you, ask. Otherwise, make a sensible assumption, say what you assumed, and keep going.",
    closingNote:
      "Keep responses direct and structured. Flag any assumption you had to make.",
    outputFormatHint: "clear prose with structured sections where useful",
  },
  openai: {
    framingNote:
      "Treat each section below as its own input — context, goals, rules, and the required format. Don't combine them.",
    closingNote: "Respond using the exact output format requested below.",
    outputFormatHint: "a response that matches the requested format exactly",
  },
  google: {
    framingNote:
      "Use all the context below — don't shorten it. Work through it in order, then write the final answer.",
    closingNote: "Base the answer on the context given. Point out anything it doesn't cover.",
    outputFormatHint: "a well-structured response that references the supplied context directly",
  },
  meta: {
    framingNote:
      "Follow the instructions exactly, in the order given. Keep it simple — don't assume extra steps.",
    closingNote: "Use the simplest format that answers the request.",
    outputFormatHint: "a simple, explicitly structured response",
  },
  mistralai: {
    framingNote:
      "Keep instructions short and direct. State the task plainly — skip extra framing or examples.",
    closingNote: "Keep the answer focused — skip the intro.",
    outputFormatHint: "a concise, directly structured response",
  },
  deepseek: {
    framingNote:
      "This task may benefit from working through it step by step before you give the final answer — especially when parts of the task affect each other.",
    closingNote: "Show the reasoning behind any decisions that aren't obvious.",
    outputFormatHint: "a structured response with reasoning made explicit where it matters",
  },
  "x-ai": {
    framingNote:
      "Answer directly, in a conversational tone. State the task plainly — don't hedge.",
    closingNote: "Keep the tone direct. Point out anything the request leaves unclear.",
    outputFormatHint: "a direct, clearly structured response",
  },
  qwen: {
    framingNote:
      "Follow the instructions exactly. If source material is in a different language than the answer, work with it directly — don't translate it first.",
    closingNote: "Keep the answer clearly structured and complete on its own.",
    outputFormatHint: "a clearly structured, self-contained response",
  },
  amazon: {
    framingNote:
      "Keep instructions short, with no repeats — this model is fast and cheap to run.",
    closingNote: "Keep the response concise and cost-efficient.",
    outputFormatHint: "a compact, self-contained response",
  },
  microsoft: {
    framingNote:
      "This is a small, efficient model with a short context window — keep instructions short, with no repeats.",
    closingNote: "Keep the answer short enough to fit this model's context window.",
    outputFormatHint: "a compact, self-contained response",
  },
};

const DEFAULT_ADAPTATION: TargetAdaptation = {
  framingNote: "Adapt the instructions below to what this model can do.",
  closingNote: "Point out any part of this prompt your model can't handle.",
  outputFormatHint: "a well-structured response appropriate to the target model",
};

/** Falls back to a generic adaptation for an unrecognized id — covers both a
 * genuinely unknown provider and pre-this-feature saved values with no
 * "provider/model" shape (e.g. the old flat "claude" / "chatgpt" strings). */
export function getAdaptation(targetModel: string): TargetAdaptation {
  const providerId = providerIdOf(targetModel);
  return providerId ? TARGET_ADAPTATIONS[providerId] : DEFAULT_ADAPTATION;
}
