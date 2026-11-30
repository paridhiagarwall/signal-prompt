import { describe, expect, it } from "vitest";
import { generateWithAI } from "./generate";
import { DEFAULT_PROMPT_CONFIG } from "@/lib/prompt-engine";
import type { InputSource } from "@/lib/prompt-engine";

/**
 * Live integration test — hits the real configured provider over the network.
 * Only runs when a provider key is actually present in the environment running
 * the test (not loaded from .env.local automatically; pass it inline, e.g.
 * `OLLAMA_API_KEY=... npx vitest run src/lib/ai/generate.live.test.ts`).
 * Skipped otherwise so the default `npm test` never depends on network access.
 */
const hasProvider = Boolean(process.env.OLLAMA_API_KEY || process.env.ANTHROPIC_API_KEY);

describe.skipIf(!hasProvider)("generateWithAI: live provider call", () => {
  it("generates a real, structured prompt from actual source material", async () => {
    const sources: InputSource[] = [
      {
        id: crypto.randomUUID(),
        type: "text",
        label: "Note",
        content:
          "Must support dark mode. Must not break existing keyboard shortcuts. Ship behind a feature flag.",
        createdAt: new Date().toISOString(),
      },
    ];

    const { prompt } = await generateWithAI({
      objective: "Build a settings page for notification preferences",
      sources,
      config: { ...DEFAULT_PROMPT_CONFIG, category: "application-development", targetModel: "claude-code" },
    });

    expect(prompt.mode).toBe("configured");
    expect(prompt.markdown).toContain("# Build a settings page for notification preferences");
    expect(prompt.markdown).toContain("_Target: Claude Code · Category: Application development_");
    expect(prompt.sections.length).toBeGreaterThan(0);
    // The constraint should survive into the real model's output, not just the demo template.
    expect(prompt.markdown.toLowerCase()).toContain("feature flag");
  }, 60_000);
});
