import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateWithAI } from "./generate";
import { ProviderError } from "./provider";
import { DEFAULT_PROMPT_CONFIG } from "@/lib/prompt-engine";
import type { InputSource } from "@/lib/prompt-engine";

function source(content: string): InputSource {
  return {
    id: crypto.randomUUID(),
    type: "text",
    label: "Note",
    content,
    createdAt: new Date().toISOString(),
  };
}

function mockFetchOnce(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
    })
  );
}

const VALID_RESPONSE = {
  content: [
    {
      type: "text",
      text: "## Objective\n\nBuild a settings page.\n\n## Requirements\n\n- Must support dark mode.",
    },
  ],
};

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("generateWithAI: missing credentials", () => {
  it("throws a not_configured ProviderError when ANTHROPIC_API_KEY is absent", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    await expect(
      generateWithAI({ objective: "Build something", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "not_configured" });
  });
});

describe("generateWithAI: successful generation", () => {
  it("returns a configured-mode prompt built from the provider's sections", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    mockFetchOnce(200, VALID_RESPONSE);

    const { prompt } = await generateWithAI({
      objective: "Build a settings page",
      sources: [source("Must support dark mode.")],
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "claude-code", category: "application-development" },
    });

    expect(prompt.mode).toBe("configured");
    expect(prompt.markdown).toContain("## Objective");
    expect(prompt.markdown).toContain("Build a settings page.");
    expect(prompt.markdown).toContain("_Target: Claude Code · Category: Application development_");
    expect(prompt.sections.length).toBeGreaterThan(0);
  });
});

describe("generateWithAI: provider errors", () => {
  beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", "test-key"));

  it("classifies 401 as an auth error", async () => {
    mockFetchOnce(401, { error: "invalid key" });
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "auth" });
  });

  it("classifies 429 as rate_limited", async () => {
    mockFetchOnce(429, { error: "rate limited" });
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("classifies 500 as network", async () => {
    mockFetchOnce(500, { error: "server error" });
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "network" });
  });

  it("classifies a fetch rejection (DNS/connection failure) as network", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("fetch failed")));
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "network" });
  });
});

describe("generateWithAI: malformed outputs", () => {
  beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", "test-key"));

  it("rejects a response with no text content", async () => {
    mockFetchOnce(200, { content: [] });
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("rejects a response with text but no recognizable ## sections", async () => {
    mockFetchOnce(200, { content: [{ type: "text", text: "just some prose, no headings" }] });
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("rejects non-JSON response bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error("not json");
        },
        text: async () => "<html>not json</html>",
      })
    );
    await expect(
      generateWithAI({ objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toMatchObject({ kind: "invalid_response" });
  });
});

describe("generateWithAI: large inputs", () => {
  beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", "test-key"));

  it("rejects source material over the size limit without calling the provider", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const hugeContent = "a".repeat(30_000);
    await expect(
      generateWithAI({ objective: "x", sources: [source(hugeContent)], config: DEFAULT_PROMPT_CONFIG })
    ).rejects.toBeInstanceOf(ProviderError);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("accepts source material within the size limit", async () => {
    mockFetchOnce(200, VALID_RESPONSE);
    const { prompt } = await generateWithAI({
      objective: "x",
      sources: [source("a".repeat(1000))],
      config: DEFAULT_PROMPT_CONFIG,
    });
    expect(prompt.mode).toBe("configured");
  });
});

describe("generateWithAI: refinement (different config, different request)", () => {
  beforeEach(() => vi.stubEnv("ANTHROPIC_API_KEY", "test-key"));

  it("sends different detail-level guidance for concise vs comprehensive", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => VALID_RESPONSE,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchSpy);

    await generateWithAI({
      objective: "x",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, detail: "concise" },
    });
    await generateWithAI({
      objective: "x",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, detail: "comprehensive" },
    });

    const bodies = fetchSpy.mock.calls.map((call) => JSON.parse(call[1].body));
    expect(bodies[0].messages[0].content).toContain("concise");
    expect(bodies[1].messages[0].content).toContain("comprehensive");
    expect(bodies[0].messages[0].content).not.toBe(bodies[1].messages[0].content);
  });

  it("reflects a changed target model in the request and output framing", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => VALID_RESPONSE,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { prompt } = await generateWithAI({
      objective: "x",
      sources: [],
      config: { ...DEFAULT_PROMPT_CONFIG, targetModel: "microsoft/phi-4" },
    });

    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.messages[0].content).toContain("small, efficient model");
    expect(prompt.markdown).toContain("_Target: Microsoft");
  });
});
