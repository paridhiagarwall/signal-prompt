import type { TargetModel } from "./types";

export interface TargetAdaptation {
  /** One line appended after the Role section, framing how the model should work. */
  framingNote: string;
  /** One line appended at the end of the prompt. */
  closingNote: string;
  outputFormatHint: string;
}

export const TARGET_ADAPTATIONS: Record<TargetModel, TargetAdaptation> = {
  claude: {
    framingNote:
      "Work from the context and constraints below. Ask only if something blocks the task; otherwise make a reasonable, stated assumption and continue.",
    closingNote:
      "Keep responses direct and structured. Flag any assumption you had to make.",
    outputFormatHint: "clear prose with structured sections where useful",
  },
  "claude-code": {
    framingNote:
      "Before changing anything, inspect the existing repository: structure, conventions, dependencies, and related code. Prefer the smallest change that satisfies the requirements, and do not claim a check passed unless you ran it.",
    closingNote:
      "Run the project's available lint, type-check, and test commands. Report exactly what you verified and what you could not.",
    outputFormatHint: "working code changes plus a short summary of what changed and why",
  },
  chatgpt: {
    framingNote:
      "Treat the sections below as separate inputs: context, goals, constraints, and the required response format. Do not merge them.",
    closingNote: "Respond using the exact output format requested below.",
    outputFormatHint: "a response that matches the requested format exactly",
  },
  llama: {
    framingNote:
      "Follow the instructions literally and in order. Keep structure simple and avoid implied steps.",
    closingNote: "Use the plainest output format that satisfies the request.",
    outputFormatHint: "a simple, explicitly structured response",
  },
  ollama: {
    framingNote:
      "This will run on a locally hosted model with limited context — keep instructions compact and avoid unnecessary repetition.",
    closingNote: "Keep the response within a reasonable length for a local model's context window.",
    outputFormatHint: "a compact, self-contained response",
  },
  other: {
    framingNote: "Adapt the instructions below to the target assistant's capabilities.",
    closingNote: "Note any part of this prompt that your target model cannot fulfill.",
    outputFormatHint: "a well-structured response appropriate to the target model",
  },
};
