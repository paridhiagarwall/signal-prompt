/**
 * A specific model, e.g. "anthropic/claude-sonnet-5.5" — see providers.ts for
 * the provider half of this. Kept as a plain string (not a fixed union) since
 * the real set of valid values comes from a live catalog (model-catalog.ts)
 * that changes over time; providers.ts's PROVIDERS list is the fixed part.
 */
export type TargetModel = string;

export const PROMPT_CATEGORIES = [
  "website-development",
  "application-development",
  "ui-ux-design",
  "prd",
  "user-stories",
  "research-analysis",
  "marketing-content",
  "automation-workflows",
  "debugging-testing",
  "chatbot",
  "voicebot",
  "writing-assistant",
  "code-assistant",
  "other",
  "general",
] as const;
export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

export const DETAIL_LEVELS = [
  "concise",
  "standard",
  "detailed",
  "comprehensive",
] as const;
export type DetailLevel = (typeof DETAIL_LEVELS)[number];

export const INPUT_SOURCE_TYPES = [
  "text",
  "transcript",
  "audio",
  "image",
  "document",
  "keywords",
  "existing-prompt",
] as const;
export type InputSourceType = (typeof INPUT_SOURCE_TYPES)[number];

export interface InputSource {
  id: string;
  type: InputSourceType;
  label: string;
  /** Text content for text-like sources, or a manual description for audio/image sources that have no transcription/vision provider configured. */
  content: string;
  fileName?: string;
  fileSize?: number;
  createdAt: string;
}

export interface PromptConfig {
  targetModel: TargetModel;
  category: PromptCategory;
  detail: DetailLevel;
  audience?: string;
  tone?: string;
  stack?: string;
  outputFormat?: string;
  constraints?: string;
  includeEdgeCases: boolean;
  includeAcceptanceCriteria: boolean;
  includeImplementationPlan: boolean;
}

export const DEFAULT_PROMPT_CONFIG: PromptConfig = {
  targetModel: "anthropic/claude-sonnet-5.5",
  category: "general",
  detail: "standard",
  includeEdgeCases: false,
  includeAcceptanceCriteria: false,
  includeImplementationPlan: false,
};

export interface NormalizedContext {
  objective: string;
  background: string[];
  keyFacts: string[];
  requirements: string[];
  constraints: string[];
  preferredOutputs: string[];
  references: { label: string; type: InputSourceType }[];
  unknowns: string[];
  conflicts: string[];
  assumptions: string[];
}

export interface PromptSection {
  key: string;
  title: string;
  body: string;
}

export interface GeneratedPrompt {
  id: string;
  title: string;
  category: PromptCategory;
  targetModel: TargetModel;
  detail: DetailLevel;
  sections: PromptSection[];
  markdown: string;
  sourceRefs: string[];
  warnings: string[];
  mode: "demo" | "configured";
  /** Optional project this prompt is grouped under. `null`/undefined = ungrouped. */
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ValidationResult {
  valid: boolean;
  warnings: string[];
}
