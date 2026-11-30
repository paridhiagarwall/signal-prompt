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
 * The SHARED (server-funded) provider is OPENROUTER_API_KEY, checked first —
 * this deployment's default, used for every signed-in user who hasn't saved
 * their own BYOK key — then OLLAMA_API_KEY, then ANTHROPIC_API_KEY, each only
 * if the one before it isn't set. Adding a shared provider means this
 * deployment pays for it (see plans.ts/usage.ts for how that's rationed).
 * Everything else below is only reachable as a user's own BYOK key (see
 * byok-repo.ts): bring an OpenAI/Google/Groq/Mistral/DeepSeek/xAI key (or a
 * second, personal OpenRouter key) and generation runs on that account
 * instead, at no cost to this deployment.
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

/** Every generation-provider id this app can call directly — the shared (env-var)
 * provider is restricted to "anthropic" | "ollama", but a signed-in user's own
 * BYOK key can be any of these. Single source of truth; byok-repo.ts's
 * ByokProviderId re-exports this rather than declaring its own copy. */
export type AiProviderId =
  | "anthropic"
  | "ollama"
  | "openai"
  | "openrouter"
  | "google"
  | "groq"
  | "mistral"
  | "deepseek"
  | "xai";

export interface CompletionResult {
  text: string;
  /** Actual USD cost of this call, when the provider reports it (currently only
   * OpenRouter, via usage accounting). null for providers that don't expose cost. */
  costUsd: number | null;
}

export interface AIProvider {
  id: AiProviderId;
  label: string;
  model: string;
  complete: (input: { system: string; prompt: string; timeoutMs?: number }) => Promise<CompletionResult>;
}

const DEFAULT_TIMEOUT_MS = 45_000;
const ANTHROPIC_MODEL = "claude-sonnet-5-5";
const OLLAMA_MODEL = "gpt-oss:120b";
const OPENAI_MODEL = "gpt-6-astra";
const OPENROUTER_MODEL = "anthropic/claude-sonnet-5.5";
const GOOGLE_MODEL = "gemini-3.8-flash";
const GROQ_MODEL = "llama-3.3-70b-versatile";
const MISTRAL_MODEL = "mistral-large-4-0";
const DEEPSEEK_MODEL = "deepseek-chat";
const XAI_MODEL = "grok-4.7";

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
      return { text, costUsd: null };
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
      return { text, costUsd: null };
    },
  };
}

/** OpenAI, OpenRouter, Groq, Mistral, DeepSeek, and xAI all speak the same
 * OpenAI-compatible chat-completions shape — one request/response parser
 * covers all six, only the base URL/model/label/id differ. */
function openAiCompatibleProvider(
  id: AiProviderId,
  label: string,
  baseUrl: string,
  model: string,
  apiKey: string
): AIProvider {
  return {
    id,
    label,
    model,
    async complete({ system, prompt, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      const res = await timedFetch(
        `${baseUrl}/chat/completions`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: prompt },
            ],
            // Only OpenRouter honors this — asks it to report the call's actual
            // USD cost on the response, so a shared-key generation's real cost
            // can be shown to the user instead of just an estimate.
            ...(id === "openrouter" ? { usage: { include: true } } : {}),
          }),
        },
        timeoutMs,
        label
      );

      if (!res.ok) throw classifyHttpError(res.status);

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new ProviderError("invalid_response", "Provider response was not valid JSON.");
      }

      const parsed = data as {
        choices?: { message?: { content?: string } }[];
        usage?: { cost?: number };
      };
      const text = parsed?.choices?.[0]?.message?.content;
      if (!text || !text.trim()) throw new ProviderError("invalid_response", "Provider returned no usable text.");
      return { text, costUsd: typeof parsed.usage?.cost === "number" ? parsed.usage.cost : null };
    },
  };
}

/** Gemini's REST API takes the key as a query param, not a header, and uses
 * its own contents/parts request shape — not OpenAI-compatible. */
function googleProvider(apiKey: string): AIProvider {
  return {
    id: "google",
    label: "Google",
    model: GOOGLE_MODEL,
    async complete({ system, prompt, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      const res = await timedFetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GOOGLE_MODEL}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
          }),
        },
        timeoutMs,
        "Google"
      );

      if (!res.ok) throw classifyHttpError(res.status);

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        throw new ProviderError("invalid_response", "Provider response was not valid JSON.");
      }

      const candidates = (data as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates;
      const text = candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
      if (!text || !text.trim()) throw new ProviderError("invalid_response", "Provider returned no usable text.");
      return { text, costUsd: null };
    },
  };
}

export function isProviderConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY || process.env.OLLAMA_API_KEY || process.env.ANTHROPIC_API_KEY);
}

/** Target-model provider ids (prompt-engine/providers.ts's ProviderId — what a
 * user is writing a prompt FOR, e.g. "mistralai") and execution-provider ids
 * (AiProviderId above — who SignalPrompt itself CALLS to generate) are two
 * different id spaces with only partial overlap. Meta, Alibaba (Qwen), Amazon,
 * and Microsoft have no single-API-key BYOK option here (see this file's
 * header comment) and map to null — generation falls back to the shared
 * provider for those rather than guessing a mismatched key. */
const TARGET_TO_EXECUTION_PROVIDER: Record<string, AiProviderId | undefined> = {
  openai: "openai",
  anthropic: "anthropic",
  google: "google",
  mistralai: "mistral",
  deepseek: "deepseek",
  "x-ai": "xai",
};

export function executionProviderForTargetProvider(targetProviderId: string): AiProviderId | null {
  return TARGET_TO_EXECUTION_PROVIDER[targetProviderId] ?? null;
}

export interface ProviderOverride {
  provider: AiProviderId;
  apiKey: string;
}

/** `override` is a signed-in user's own BYOK key (see byok-repo.ts) — takes
 * priority over the shared server-configured provider when present. */
export function getConfiguredProvider(override?: ProviderOverride | null): AIProvider | null {
  if (override) {
    const { provider, apiKey } = override;
    switch (provider) {
      case "anthropic":
        return anthropicProvider(apiKey);
      case "ollama":
        return ollamaProvider(apiKey);
      case "openai":
        return openAiCompatibleProvider("openai", "OpenAI", "https://api.openai.com/v1", OPENAI_MODEL, apiKey);
      case "openrouter":
        return openAiCompatibleProvider(
          "openrouter",
          "OpenRouter",
          "https://openrouter.ai/api/v1",
          OPENROUTER_MODEL,
          apiKey
        );
      case "groq":
        return openAiCompatibleProvider("groq", "Groq", "https://api.groq.com/openai/v1", GROQ_MODEL, apiKey);
      case "mistral":
        return openAiCompatibleProvider("mistral", "Mistral", "https://api.mistral.ai/v1", MISTRAL_MODEL, apiKey);
      case "deepseek":
        return openAiCompatibleProvider("deepseek", "DeepSeek", "https://api.deepseek.com", DEEPSEEK_MODEL, apiKey);
      case "xai":
        return openAiCompatibleProvider("xai", "xAI", "https://api.x.ai/v1", XAI_MODEL, apiKey);
      case "google":
        return googleProvider(apiKey);
    }
  }

  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (openrouterKey) {
    return openAiCompatibleProvider(
      "openrouter",
      "OpenRouter",
      "https://openrouter.ai/api/v1",
      OPENROUTER_MODEL,
      openrouterKey
    );
  }

  const ollamaKey = process.env.OLLAMA_API_KEY;
  if (ollamaKey) return ollamaProvider(ollamaKey);

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) return anthropicProvider(anthropicKey);

  return null;
}
