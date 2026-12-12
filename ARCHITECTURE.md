# Architecture — SignalPrompt

```mermaid
flowchart TB
    Browser["Browser<br/>Next.js 16 App Router (Client Components)<br/>Zustand, Tailwind v4, shadcn/ui"]

    subgraph Server["Next.js Server (Server Actions / Route Handlers)"]
        Gen["Generation engine<br/>src/lib/ai/generate.ts"]
        Quota["Quota + feature gates<br/>src/lib/usage.ts<br/>(generations, sources, categories)"]
        Crypto["BYOK secret box<br/>AES-256-GCM<br/>src/lib/crypto/secret-box.ts"]
        PayHandler["Razorpay signature<br/>verification"]
    end

    Browser -->|Server Action calls| Server

    subgraph Providers["Generation providers (shared chain, first configured)"]
        OpenRouter["OpenRouter"]
        OllamaCloud["Ollama Cloud"]
        Anthropic["Anthropic"]
    end

    subgraph BYOK["BYOK — 9 providers, user's own key"]
        BYOKProviders["Anthropic / OpenAI / Google / OpenRouter /<br/>Groq / Ollama Cloud / Mistral / DeepSeek / xAI"]
    end

    Gen -->|no key saved| OpenRouter
    OpenRouter -.fallback.-> OllamaCloud
    OllamaCloud -.fallback.-> Anthropic
    Gen -->|user key saved, decrypted only here| BYOKProviders
    Crypto <--> Gen

    Supabase[("Supabase<br/>Postgres + Row Level Security<br/>Auth")]
    Server -->|RLS-enforced queries| Supabase
    Quota <--> Supabase

    Razorpay["Razorpay<br/>Subscriptions (auto-renewing)"]
    PayHandler <-->|KEY_SECRET server-only| Razorpay

    LocalStorage["Browser localStorage<br/>(guest / demo mode, no env vars)"]
    Browser -.no Supabase configured.-> LocalStorage

    SEO["Static SEO surface<br/>robots.ts / sitemap.ts / llms.txt<br/>/templates/[slug] · /for/[provider]"]
    Crawler["Search engines & AI answer engines<br/>(ChatGPT, Perplexity, Google)"]
    Crawler -.crawls, no auth, no Server Action.-> SEO
```

## Notes

- **Two independent concepts:** the *generation provider* (writes the prompt) and the *target model* (what the prompt is written for) never share a code path — confusing them is the most common misread of this diagram.
- Demo mode has no server dependency at all: no provider key, no Supabase, no Razorpay — output comes from a deterministic local engine, visibly labeled.
- A BYOK key is decrypted only inside the Server Action that calls its provider; it never sits decrypted anywhere else, and it is never counted against `generation_log`/`user_plans` quota.
- `RAZORPAY_KEY_SECRET` never reaches the client; only the publishable `NEXT_PUBLIC_RAZORPAY_KEY_ID` does.
- The static SEO surface is a separate, unauthenticated code path — no
  Server Action, no Supabase query, no Razorpay call. It reads the same
  template/provider data the workspace uses, statically generated at
  build time.

---
*Generated from the current codebase and README on 2026-12-12.*
