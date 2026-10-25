import { describe, expect, it } from "vitest";
import { generatePromptDemo } from "./generate";
import { DEFAULT_PROMPT_CONFIG } from "./types";
import type { InputSource } from "./types";

function source(overrides: Partial<InputSource>): InputSource {
  return {
    id: crypto.randomUUID(),
    type: "text",
    label: "Note",
    content: "",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("generatePromptDemo", () => {
  it("produces a structured prompt in demo mode from an objective alone", () => {
    const result = generatePromptDemo({
      objective: "Build a settings page for notification preferences",
      sources: [],
      config: DEFAULT_PROMPT_CONFIG,
    });

    expect(result.mode).toBe("demo");
    expect(result.markdown).toContain("## Objective");
    expect(result.markdown).toContain("Build a settings page for notification preferences");
    expect(result.sections.length).toBeGreaterThan(0);
  });

  it("flags a missing objective as a warning instead of inventing one", () => {
    const result = generatePromptDemo({
      objective: "",
      sources: [],
      config: DEFAULT_PROMPT_CONFIG,
    });

    expect(result.warnings.some((w) => w.toLowerCase().includes("objective"))).toBe(true);
  });

  it("adapts section labels to the selected category", () => {
    const withCode = generatePromptDemo({
      objective: "Refactor the auth module",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, category: "application-development" },
    });
    const withResearch = generatePromptDemo({
      objective: "Research a market",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, category: "research-analysis" },
    });

    expect(withCode.markdown).toContain("Implementation instructions");
    expect(withResearch.markdown).toContain("Research methodology");
  });

  it("changes framing per target provider", () => {
    const deepseek = generatePromptDemo({
      objective: "Fix a failing test",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "deepseek/deepseek-v4-pro-0813" },
    });
    const openai = generatePromptDemo({
      objective: "Fix a failing test",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "openai/gpt-6-astra" },
    });

    expect(deepseek.markdown).toContain("working through it step by step");
    expect(openai.markdown).not.toContain("working through it step by step");
  });

  it("carries explicit constraints from source material into the final prompt", () => {
    const result = generatePromptDemo({
      objective: "Build a landing page",
      sources: [
        source({ type: "text", content: "Must not use any paid third-party APIs." }),
      ],
      config: DEFAULT_PROMPT_CONFIG,
    });

    expect(result.markdown).toContain("Must not use any paid third-party APIs.");
    expect(result.warnings.some((w) => w.includes("constraint"))).toBe(false);
  });

  it("includes edge cases and acceptance criteria only when requested or defaulted by category", () => {
    const general = generatePromptDemo({
      objective: "Write a tagline",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, category: "general" },
    });
    const debugging = generatePromptDemo({
      objective: "Fix the checkout bug",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, category: "debugging-testing" },
    });

    expect(general.markdown).not.toContain("## Edge cases");
    expect(debugging.markdown).toContain("## Edge cases");
  });

  it("never claims a model call occurred", () => {
    const result = generatePromptDemo({
      objective: "Summarize this",
      sources: [],
      config: DEFAULT_PROMPT_CONFIG,
    });

    expect(result.markdown.toLowerCase()).not.toContain("according to the ai");
    expect(result.mode).toBe("demo");
  });
});
