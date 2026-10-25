import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROMPT_CONFIG } from "@/lib/prompt-engine";

const headersMock = vi.fn();
vi.mock("next/headers", () => ({ headers: () => headersMock() }));

function fakeHeaders(ip: string) {
  return { get: (name: string) => (name === "x-forwarded-for" ? ip : null) };
}

function randomIp(prefix: string) {
  return `${prefix}.${Math.floor(Math.random() * 255)}`;
}

describe("generateWithProviderAction: rate limiting", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("./generate");
  });

  it("never rate-limits demo mode — no provider configured means no provider quota to protect", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("OLLAMA_API_KEY", "");
    const ip = randomIp("203.0.113");
    headersMock.mockImplementation(async () => fakeHeaders(ip));
    const { generateWithProviderAction } = await import("./generate-action");

    const opts = { objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG };

    // Well past the 15-request/5-minute limit that applies when a real
    // provider IS configured — every single one of these must still resolve
    // "not_configured", never "rate_limited", because no provider call is
    // ever made in demo mode.
    for (let i = 0; i < 30; i++) {
      const outcome = await generateWithProviderAction(opts);
      expect(outcome).toMatchObject({ ok: false, kind: "not_configured" });
    }
  });

  it("rate-limits a requester after exceeding the per-window limit once a provider IS configured", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "fake-key-for-test");
    vi.doMock("./generate", () => ({
      generateWithAI: vi.fn().mockResolvedValue({
        id: "x",
        title: "x",
        category: "general",
        targetModel: "claude",
        detail: "standard",
        sections: [],
        markdown: "x",
        sourceRefs: [],
        warnings: [],
        mode: "configured",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
      }),
    }));
    const ip = randomIp("203.0.114");
    headersMock.mockImplementation(async () => fakeHeaders(ip));
    const { generateWithProviderAction } = await import("./generate-action");

    const opts = { objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG };

    let lastOutcome;
    for (let i = 0; i < 16; i++) {
      lastOutcome = await generateWithProviderAction(opts);
    }
    expect(lastOutcome).toMatchObject({ ok: false, kind: "rate_limited" });
  });

  it("rate limiting is scoped per requester, independent of other requesters", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "fake-key-for-test");
    vi.doMock("./generate", () => ({
      generateWithAI: vi.fn().mockRejectedValue(
        Object.assign(new Error("boom"), { name: "ProviderError", kind: "invalid_response" })
      ),
    }));
    const ip = randomIp("203.0.115");
    headersMock.mockImplementation(async () => fakeHeaders(ip));
    const { generateWithProviderAction } = await import("./generate-action");

    const opts = { objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG };
    for (let i = 0; i < 16; i++) {
      await generateWithProviderAction(opts);
    }

    const otherIp = randomIp("198.51.101");
    headersMock.mockImplementation(async () => fakeHeaders(otherIp));
    const fromOtherRequester = await generateWithProviderAction(opts);
    expect(fromOtherRequester).not.toMatchObject({ kind: "rate_limited" });
  });
});
