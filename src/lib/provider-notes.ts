import type { ProviderId } from "@/lib/prompt-engine";

/** One-line, provider-specific adaptation notes — shared by the homepage's
 * "Built for the tools you already use" section and the /for/[provider]
 * detail pages, so the copy can't drift between the two. */
export const PROVIDER_NOTES: Record<ProviderId, string> = {
  openai: "Separated instructions, context, goals, and response format.",
  anthropic: "Clear context, direct instructions, explicit constraints.",
  google: "Full context used directly, not summarized away.",
  meta: "Explicit, literal task instructions in a plain format.",
  mistralai: "Concise, direct task framing with no extra preamble.",
  deepseek: "Reasoning made explicit for multi-step tasks.",
  "x-ai": "Direct, conversational instructions.",
  qwen: "Explicit structure, native multilingual handling.",
  amazon: "Compact instructions for a fast, cost-efficient model.",
  microsoft: "Compact instructions for a small, efficient model.",
};
