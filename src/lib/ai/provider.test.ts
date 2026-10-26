import { beforeEach, describe, expect, it, vi } from "vitest";
import { getConfiguredProvider, type AiProviderId } from "./provider";

const BYOK_PROVIDERS: { id: AiProviderId; model: string }[] = [
  { id: "anthropic", model: "claude-sonnet-5-5" },
  { id: "ollama", model: "gpt-oss:120b" },
  { id: "openai", model: "gpt-6-astra" },
  { id: "openrouter", model: "anthropic/claude-sonnet-5.5" },
  { id: "google", model: "gemini-3.8-flash" },
  { id: "groq", model: "llama-3.3-70b-versatile" },
  { id: "mistral", model: "mistral-large-4-0" },
  { id: "deepseek", model: "deepseek-chat" },
  { id: "xai", model: "grok-4.7" },
];

describe("getConfiguredProvider with a BYOK override", () => {
  it.each(BYOK_PROVIDERS)("resolves $id to a provider with a matching id and model", ({ id, model }) => {
    const provider = getConfiguredProvider({ provider: id, apiKey: "test-key" });
    expect(provider).not.toBeNull();
    expect(provider?.id).toBe(id);
    expect(provider?.model).toBe(model);
    expect(provider?.label.length).toBeGreaterThan(0);
  });

  it("every BYOK provider exposes a callable complete()", () => {
    for (const { id } of BYOK_PROVIDERS) {
      const provider = getConfiguredProvider({ provider: id, apiKey: "test-key" });
      expect(typeof provider?.complete).toBe("function");
    }
  });
});

describe("getConfiguredProvider without an override", () => {
  beforeEach(() => {
    vi.stubEnv("OLLAMA_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
  });

  it("returns null when no shared env-var key and no override are present", () => {
    expect(getConfiguredProvider(null)).toBeNull();
    expect(getConfiguredProvider(undefined)).toBeNull();
  });
});
