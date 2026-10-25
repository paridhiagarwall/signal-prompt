/**
 * Provider-independent AI boundary. Every call to an external model goes through
 * this module — UI components never call a provider API directly, and this file
 * is only ever imported from server-only code (src/lib/ai/generate.ts, reached
 * through a "use server" action) so the API key never reaches the client bundle.
 *
 * "Provider" here means the generation service SignalPrompt itself calls to
 * WRITE a prompt. It is unrelated to "target model" — the tool (Claude, Claude
 * Code, ChatGPT, Llama, Ollama, other) the generated prompt is written FOR. See
 * generate.ts for that distinction enforced in the system prompt.
 *
 * Two providers are supported. OLLAMA_API_KEY is checked first (the currently
 * active configuration); ANTHROPIC_API_KEY works too if set instead/as well.
 */

export type ProviderErrorKind =
  | "not_configured"
  | "auth"
  | "rate_limited"
  | "timeout"
  | "network"
  | "invalid_response"
  | "unknown";

export class ProviderError extends Error {
  kind: ProviderErrorKind;
  constructor(kind: ProviderErrorKind, message: string) {
    super(message);
    this.name = "ProviderError";
    this.kind = kind;
  }
}

export interface AIProvider {
  id: "anthropic" | "ollama";
  label: string;
  model: string;
  complete: (input: { system: string; prompt: string; timeoutMs?: number }) => Promise<string>;
}

const DEFAULT_TIMEOUT_MS = 45_000;
const ANTHROPIC_MODEL = "claude-sonnet-5-5";
const OLLAMA_MODEL = "gpt-oss:120b";

async function timedFetch(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  label: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ProviderError("timeout", `Request to ${label} timed out after ${timeoutMs}ms.`);
    }
    throw new ProviderError("network", "Could not reach the provider — check network connectivity.");
  } finally {
    clearTimeout(timer);
  }
}

function classifyHttpError(status: number): ProviderError {
  if (status === 401 || status === 403) return new ProviderError("auth", "Provider rejected the API key.");
  if (status === 429) return new ProviderError("rate_limited", "Provider rate limit reached. Try again shortly.");
  if (status >= 500) return new ProviderError("network", `Provider had a server error (${status}).`);
  return new ProviderError("invalid_response", `Provider rejected the request (${status}).`);
}

function anthropicProvider(apiKey: string): AIProvider {
  return {
    id: "anthropic",
    label: "Anthropic",
    model: ANTHROPIC_MODEL,
    async complete({ system, prompt, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      const res = await timedFetch(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: ANTHROPIC_MODEL,
            max_tokens: 3072,
            system,
            messages: [{ role: "user", content: prompt }],
          }),
        },
        timeoutMs,
        ANTHROPIC_MODEL
      );

      if (!res.ok) throw classifyHttpError(res.status);

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new ProviderError("invalid_response", "Provider response was not valid JSON.");
      }

      const content = (data as { content?: { type: string; text?: string }[] })?.content;
      const text = content?.find((block) => block.type === "text")?.text;
      if (!text || !text.trim()) throw new ProviderError("invalid_response", "Provider returned no usable text.");
      return text;
    },
  };
}

function ollamaProvider(apiKey: string): AIProvider {
  return {
    id: "ollama",
    label: "Ollama Cloud",
    model: OLLAMA_MODEL,
    async complete({ system, prompt, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      const res = await timedFetch(
        "https://ollama.com/api/chat",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: OLLAMA_MODEL,
            stream: false,
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
          }),
        },
        timeoutMs,
        OLLAMA_MODEL
      );

      if (!res.ok) throw classifyHttpError(res.status);

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new ProviderError("invalid_response", "Provider response was not valid JSON.");
      }

      const text = (data as { message?: { content?: string } })?.message?.content;
      if (!text || !text.trim()) throw new ProviderError("invalid_response", "Provider returned no usable text.");
      return text;
    },
  };
}

export function isProviderConfigured(): boolean {
  return Boolean(process.env.OLLAMA_API_KEY || process.env.ANTHROPIC_API_KEY);
}

export interface ProviderOverride {
  provider: "anthropic" | "ollama";
  apiKey: string;
}

/** `override` is a signed-in user's own BYOK key (see byok-repo.ts) — takes
 * priority over the shared server-configured provider when present. */
export function getConfiguredProvider(override?: ProviderOverride | null): AIProvider | null {
  if (override) {
    return override.provider === "anthropic" ? anthropicProvider(override.apiKey) : ollamaProvider(override.apiKey);
  }

  const ollamaKey = process.env.OLLAMA_API_KEY;
  if (ollamaKey) return ollamaProvider(ollamaKey);

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) return anthropicProvider(anthropicKey);

  return null;
}
