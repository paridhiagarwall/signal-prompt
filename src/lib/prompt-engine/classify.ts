import type { PromptCategory } from "./types";

const CATEGORY_KEYWORDS: Record<PromptCategory, string[]> = {
  "website-development": ["website", "landing page", "marketing site", "webpage", "homepage", "seo"],
  "application-development": ["app", "application", "feature", "backend", "api", "database", "build a"],
  "ui-ux-design": ["design", "layout", "wireframe", "figma", "ui", "ux", "screen", "component", "mockup"],
  prd: ["requirements", "prd", "spec", "scope", "stakeholder", "roadmap"],
  "user-stories": ["user story", "as a user", "acceptance criteria", "backlog", "epic"],
  "research-analysis": ["research", "analyze", "analysis", "market", "survey", "data", "report"],
  "marketing-content": ["marketing", "copy", "campaign", "social post", "newsletter", "ad copy", "blog"],
  "automation-workflows": ["automate", "workflow", "pipeline", "cron", "integration", "trigger"],
  "debugging-testing": ["bug", "error", "fails", "test", "debug", "broken", "stack trace", "crash"],
  chatbot: ["chatbot", "chat bot", "conversational agent", "support bot", "messaging bot"],
  voicebot: ["voicebot", "voice bot", "ivr", "voice assistant", "speech agent", "call flow"],
  "writing-assistant": ["write a", "essay", "article", "rewrite", "proofread", "draft a letter"],
  "code-assistant": ["code review", "refactor", "write code", "function", "algorithm", "snippet"],
  other: [],
  general: [],
};

export function suggestCategory(text: string): PromptCategory | null {
  const lower = text.toLowerCase();
  if (!lower.trim()) return null;

  let best: PromptCategory | null = null;
  let bestScore = 0;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [
    PromptCategory,
    string[],
  ][]) {
    const score = keywords.reduce(
      (acc, kw) => acc + (lower.includes(kw) ? 1 : 0),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      best = category;
    }
  }

  return bestScore > 0 ? best : null;
}
