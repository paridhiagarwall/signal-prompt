import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROMPT_CONFIG } from "@/lib/prompt-engine";

const headersMock = vi.fn();
vi.mock("next/headers", () => ({ headers: () => headersMock() }));

function fakeHeaders(ip: string) {
  return { get: (name: string) => (name === "x-forwarded-for" ? ip : null) };
}

describe("generateWithProviderAction: rate limiting", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("ANTHROPIC_API_KEY", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("blocks a requester after exceeding the per-window limit, independent of other requesters", async () => {
    const ip = `203.0.113.${Math.floor(Math.random() * 255)}`;
    headersMock.mockImplementation(async () => fakeHeaders(ip));
    const { generateWithProviderAction } = await import("./generate-action");

    const opts = { objective: "x", sources: [], config: DEFAULT_PROMPT_CONFIG };

    let lastOutcome;
    for (let i = 0; i < 16; i++) {
      lastOutcome = await generateWithProviderAction(opts);
    }

    // Every one of these calls has no provider configured, so successful calls
    // return kind "not_configured" — the 16th should instead be rate_limited.
    expect(lastOutcome).toMatchObject({ ok: false, kind: "rate_limited" });

    const otherIp = `198.51.100.${Math.floor(Math.random() * 255)}`;
    headersMock.mockImplementation(async () => fakeHeaders(otherIp));
    const fromOtherRequester = await generateWithProviderAction(opts);
    expect(fromOtherRequester).toMatchObject({ ok: false, kind: "not_configured" });
  });
});
