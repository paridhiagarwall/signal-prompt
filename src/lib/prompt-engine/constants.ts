import type {
  DetailLevel,
  InputSourceType,
  PromptCategory,
  TargetModel,
} from "./types";

export const TARGET_MODEL_LABELS: Record<TargetModel, string> = {
  claude: "Claude",
  "claude-code": "Claude Code",
  chatgpt: "ChatGPT",
  llama: "Llama",
  ollama: "Ollama",
  other: "Other",
};

export const TARGET_MODEL_DESCRIPTIONS: Record<TargetModel, string> = {
  claude: "Clear context, direct instructions, explicit constraints.",
  "claude-code":
    "Repository inspection, implementation steps, tests, acceptance criteria.",
  chatgpt: "Separated instructions, context, goals, and response format.",
  llama: "Explicit task instructions and a plain, supported output format.",
  ollama: "Compatible with locally hosted models and their limits.",
  other: "Generic, well-structured prompt with editable notes.",
};

export const PROMPT_CATEGORY_LABELS: Record<PromptCategory, string> = {
  "website-development": "Website development",
  "application-development": "Application development",
  "ui-ux-design": "UI/UX design",
  prd: "Product requirements document",
  "user-stories": "User stories & acceptance criteria",
  "research-analysis": "Research & analysis",
  "marketing-content": "Marketing & content",
  "automation-workflows": "Automation workflows",
  "debugging-testing": "Debugging & testing",
  general: "General-purpose prompt",
};

export const DETAIL_LEVEL_LABELS: Record<DetailLevel, string> = {
  concise: "Concise",
  standard: "Standard",
  detailed: "Detailed",
  comprehensive: "Comprehensive",
};

export const DETAIL_LEVEL_DESCRIPTIONS: Record<DetailLevel, string> = {
  concise: "Short, to the point, essentials only.",
  standard: "Balanced detail for everyday use.",
  detailed: "Thorough context and explicit instructions.",
  comprehensive: "Exhaustive — every section, fully expanded.",
};

export const INPUT_SOURCE_LABELS: Record<InputSourceType, string> = {
  text: "Notes",
  transcript: "Transcript / MoM",
  audio: "Audio",
  image: "Screenshot / image",
  document: "Document",
  keywords: "Keywords",
  "existing-prompt": "Existing prompt",
};
