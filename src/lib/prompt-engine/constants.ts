import type {
  DetailLevel,
  InputSourceType,
  PromptCategory,
} from "./types";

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
  chatbot: "Chatbot",
  voicebot: "Voicebot",
  "writing-assistant": "Writing assistant",
  "code-assistant": "Code assistant",
  other: "Other",
  general: "General-purpose prompt",
};

export const PROMPT_CATEGORY_GROUPS: { label: string; categories: PromptCategory[] }[] = [
  {
    label: "Build & ship",
    categories: [
      "website-development",
      "application-development",
      "ui-ux-design",
      "debugging-testing",
      "automation-workflows",
    ],
  },
  {
    label: "Plan & docs",
    categories: ["prd", "user-stories", "research-analysis"],
  },
  {
    label: "Content",
    categories: ["marketing-content", "writing-assistant"],
  },
  {
    label: "AI agents",
    categories: ["chatbot", "voicebot", "code-assistant"],
  },
  {
    label: "Other",
    categories: ["other", "general"],
  },
];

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
