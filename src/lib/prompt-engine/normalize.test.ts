import { describe, expect, it } from "vitest";
import { normalizeContext } from "./normalize";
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

describe("normalizeContext", () => {
  it("splits requirement and constraint lines into separate buckets", () => {
    const context = normalizeContext(
      [
        source({
          content: "Must support dark mode.\nMust not break existing keyboard shortcuts.",
        }),
      ],
      DEFAULT_PROMPT_CONFIG,
      ""
    );

    expect(context.requirements.some((r) => r.includes("dark mode"))).toBe(true);
    expect(context.constraints.some((c) => c.includes("keyboard shortcuts"))).toBe(true);
  });

  it("parses comma-separated keyword sources into key facts", () => {
    const context = normalizeContext(
      [source({ type: "keywords", content: "dashboard, charts, filters" })],
      DEFAULT_PROMPT_CONFIG,
      ""
    );

    expect(context.keyFacts).toEqual(["dashboard", "charts", "filters"]);
  });

  it("flags when no audience was specified", () => {
    const context = normalizeContext([], DEFAULT_PROMPT_CONFIG, "Build something");
    expect(context.unknowns.some((u) => u.toLowerCase().includes("audience"))).toBe(true);
  });

  it("does not flag missing audience once one is provided", () => {
    const context = normalizeContext(
      [],
      { ...DEFAULT_PROMPT_CONFIG, audience: "developers" },
      "Build something"
    );
    expect(context.unknowns.some((u) => u.toLowerCase().includes("audience"))).toBe(false);
  });
});
