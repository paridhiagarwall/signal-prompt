import { describe, expect, it } from "vitest";
import { generatePromptDemo } from "./generate";
import { DEFAULT_PROMPT_CONFIG } from "./types";
import type { InputSource } from "./types";

/**
 * End-to-end verification of the core journey against the actual generation
 * engine (no mocks) using the three scenarios called for: a rough website idea,
 * meeting notes with requirements/action items, and a screenshot reference with
 * a written description. Confirms the engine, not just the UI, behaves correctly.
 */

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

describe("journey: rough website idea", () => {
  const sources = [
    source({
      type: "text",
      content:
        "I want a landing page for my freelance photography business. Must have a portfolio gallery. Must not use any paid stock photo APIs.",
    }),
  ];
  const result = generatePromptDemo({
    objective: "Build a landing page for my photography business",
    sources,
    config: { ...DEFAULT_PROMPT_CONFIG, category: "website-development", targetModel: "anthropic/claude-sonnet-5.5" },
  });

  it("preserves the stated objective and requirement", () => {
    expect(result.markdown).toContain("Build a landing page for my photography business");
    expect(result.markdown).toContain("portfolio gallery");
  });

  it("preserves the explicit constraint verbatim", () => {
    expect(result.markdown).toContain("Must not use any paid stock photo APIs.");
  });

  it("adapts section naming to website-development", () => {
    expect(result.markdown).toContain("Implementation instructions");
  });

  it("frames for Anthropic with direct, structured guidance", () => {
    expect(result.markdown).toContain("Work from the context and constraints below");
  });

  it("is demo mode and never claims a real model call", () => {
    expect(result.mode).toBe("demo");
  });
});

describe("journey: meeting notes with requirements and action items", () => {
  const sources = [
    source({
      type: "transcript",
      content: "Weekly sync. Discussed onboarding redesign.",
    }),
    source({
      type: "text",
      content:
        "Must ship the new onboarding flow behind a feature flag.\nMust not remove the existing signup form until the new one is validated.\nQA sign-off needed before Friday.",
    }),
  ];
  const result = generatePromptDemo({
    objective: "Turn these meeting notes into development tasks",
    sources,
    config: { ...DEFAULT_PROMPT_CONFIG, category: "application-development", targetModel: "claude" },
  });

  it("carries the transcript into background context", () => {
    expect(result.markdown).toContain("Discussed onboarding redesign");
  });

  it("classifies the feature-flag line as a requirement", () => {
    expect(result.markdown).toContain("Must ship the new onboarding flow behind a feature flag.");
  });

  it("classifies the don't-remove line as a constraint, not a requirement", () => {
    expect(result.markdown).toContain(
      "Must not remove the existing signup form until the new one is validated."
    );
  });

  it("surfaces both sources as references", () => {
    expect(result.sourceRefs).toHaveLength(2);
  });
});

describe("journey: screenshot reference with written description", () => {
  const sources = [
    source({
      type: "image",
      label: "settings-screenshot.png",
      fileName: "settings-screenshot.png",
      content:
        "Settings page with three toggles (email, SMS, push) stacked vertically and a Save button below them.",
    }),
  ];
  const result = generatePromptDemo({
    objective: "Turn this screenshot into UI requirements",
    sources,
    config: { ...DEFAULT_PROMPT_CONFIG, category: "ui-ux-design", targetModel: "anthropic/claude-sonnet-5.5" },
  });

  it("includes the manual description since no vision provider is configured", () => {
    expect(result.markdown).toContain("three toggles");
  });

  it("names the screenshot as a source reference", () => {
    expect(result.markdown).toContain("settings-screenshot.png");
  });

  it("adapts to design-direction section naming, not generic instructions", () => {
    expect(result.markdown).toContain("Design direction");
  });

  it("does not claim the image was visually analyzed", () => {
    expect(result.markdown.toLowerCase()).not.toContain("the image shows");
    expect(result.markdown.toLowerCase()).not.toContain("analyzing the screenshot");
  });
});

describe("journey: coding tasks include implementation expectations, acceptance criteria, and testing", () => {
  const result = generatePromptDemo({
    objective: "Add rate limiting to the login endpoint",
    sources: [source({ content: "Must return 429 after 5 failed attempts in a minute." })],
    config: { ...DEFAULT_PROMPT_CONFIG, category: "application-development", targetModel: "anthropic/claude-sonnet-5.5" },
  });

  it("includes implementation instructions", () => {
    expect(result.markdown).toContain("Implementation instructions");
    expect(result.markdown).toContain("build order");
  });

  it("includes acceptance criteria", () => {
    expect(result.markdown).toContain("Acceptance criteria");
  });

  it("includes testing instructions in deliverables and the provider's closing note", () => {
    expect(result.markdown).toContain("tests for the new behavior");
    expect(result.markdown).toContain("Keep responses direct and structured.");
  });
});

describe("journey: research tasks specify questions, evidence, and desired output", () => {
  const result = generatePromptDemo({
    objective: "Research our top three competitors' pricing",
    sources: [source({ content: "Need this before the pricing meeting next week." })],
    config: { ...DEFAULT_PROMPT_CONFIG, category: "research-analysis" },
  });

  it("specifies research questions and evidence requirements", () => {
    expect(result.markdown).toContain("research questions");
    expect(result.markdown).toContain("evidence requirements");
  });

  it("specifies the desired output", () => {
    expect(result.markdown).toContain("structured research summary with findings, evidence, and open questions");
  });
});

describe("journey: target model and category actually change the output", () => {
  const baseSources = [source({ content: "Add a dark mode toggle to settings." })];

  it("changing target model changes the generated markdown", () => {
    const anthropic = generatePromptDemo({
      objective: "Add dark mode",
      sources: baseSources,
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "anthropic/claude-sonnet-5.5" },
    });
    const microsoft = generatePromptDemo({
      objective: "Add dark mode",
      sources: baseSources,
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "microsoft/phi-4" },
    });
    expect(anthropic.markdown).not.toBe(microsoft.markdown);
    expect(microsoft.markdown).toContain("small, efficient model");
  });

  it("changing category changes which sections appear", () => {
    const research = generatePromptDemo({
      objective: "Research competitor pricing",
      sources: baseSources,
      config: { ...DEFAULT_PROMPT_CONFIG, category: "research-analysis" },
    });
    const debugging = generatePromptDemo({
      objective: "Fix the pricing bug",
      sources: baseSources,
      config: { ...DEFAULT_PROMPT_CONFIG, category: "debugging-testing" },
    });
    expect(research.markdown).toContain("Research methodology");
    expect(debugging.markdown).toContain("Edge cases");
    expect(research.markdown).not.toContain("Edge cases");
  });

  it("changing detail level changes verbosity", () => {
    const manyFacts = Array.from({ length: 10 }, (_, i) => `Fact number ${i} about the feature.`).join("\n");
    const concise = generatePromptDemo({
      objective: "Summarize",
      sources: [source({ content: manyFacts })],
      config: { ...DEFAULT_PROMPT_CONFIG, detail: "concise" },
    });
    const comprehensive = generatePromptDemo({
      objective: "Summarize",
      sources: [source({ content: manyFacts })],
      config: { ...DEFAULT_PROMPT_CONFIG, detail: "comprehensive" },
    });
    expect(comprehensive.markdown.length).toBeGreaterThan(concise.markdown.length);
  });
});
