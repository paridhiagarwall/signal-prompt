import { describe, expect, it } from "vitest";
import type { GeneratedPrompt } from "@/lib/prompt-engine";
import { bucketByDay, countByCategory, countByProvider, promptsSince } from "./analytics";

function prompt(overrides: Partial<GeneratedPrompt> = {}): GeneratedPrompt {
  return {
    id: crypto.randomUUID(),
    title: "Untitled",
    category: "general",
    targetModel: "anthropic/claude-sonnet-5.5",
    detail: "standard",
    sections: [],
    markdown: "",
    sourceRefs: [],
    warnings: [],
    mode: "demo",
    createdAt: new Date("2026-10-20T12:00:00Z").toISOString(),
    updatedAt: new Date("2026-10-20T12:00:00Z").toISOString(),
    version: 1,
    ...overrides,
  };
}

describe("countByCategory", () => {
  it("groups by category and sorts highest-count first", () => {
    const rows = countByCategory([
      prompt({ category: "general" }),
      prompt({ category: "debugging-testing" }),
      prompt({ category: "general" }),
    ]);
    expect(rows[0]).toEqual({ label: expect.any(String), count: 2 });
    expect(rows[1].count).toBe(1);
  });

  it("returns an empty array for no prompts", () => {
    expect(countByCategory([])).toEqual([]);
  });
});

describe("countByProvider", () => {
  it("derives the provider from the targetModel prefix", () => {
    const rows = countByProvider([
      prompt({ targetModel: "anthropic/claude-sonnet-5.5" }),
      prompt({ targetModel: "anthropic/claude-opus-5.5" }),
      prompt({ targetModel: "openai/gpt-6-astra" }),
    ]);
    expect(rows[0]).toEqual({ label: "Anthropic", count: 2 });
    expect(rows[1]).toEqual({ label: "OpenAI", count: 1 });
  });

  it("buckets unrecognized/legacy targetModel values under Other", () => {
    const rows = countByProvider([prompt({ targetModel: "claude-code" })]);
    expect(rows).toEqual([{ label: "Other", count: 1 }]);
  });
});

describe("bucketByDay", () => {
  it("returns exactly `days` buckets ending on `now`, oldest first", () => {
    const now = new Date("2026-10-26T15:00:00");
    const buckets = bucketByDay([], 7, now);
    expect(buckets).toHaveLength(7);
    expect(buckets[0].date).toBe("2026-10-20");
    expect(buckets[6].date).toBe("2026-10-26");
  });

  it("counts a prompt into its local calendar day", () => {
    const now = new Date("2026-10-26T15:00:00");
    const buckets = bucketByDay(
      [prompt({ createdAt: new Date("2026-10-24T09:30:00").toISOString() })],
      7,
      now
    );
    const day = buckets.find((b) => b.date === "2026-10-24");
    expect(day?.count).toBe(1);
    expect(buckets.reduce((sum, b) => sum + b.count, 0)).toBe(1);
  });

  it("drops prompts older than the window", () => {
    const now = new Date("2026-10-26T15:00:00");
    const buckets = bucketByDay(
      [prompt({ createdAt: new Date("2026-09-01T09:30:00").toISOString() })],
      7,
      now
    );
    expect(buckets.reduce((sum, b) => sum + b.count, 0)).toBe(0);
  });
});

describe("promptsSince", () => {
  it("counts only prompts within the window", () => {
    const now = new Date("2026-10-26T12:00:00Z").getTime();
    const count = promptsSince(
      [
        prompt({ createdAt: new Date("2026-10-25T12:00:00Z").toISOString() }),
        prompt({ createdAt: new Date("2026-10-01T12:00:00Z").toISOString() }),
      ],
      7 * 24 * 60 * 60 * 1000,
      now
    );
    expect(count).toBe(1);
  });
});
