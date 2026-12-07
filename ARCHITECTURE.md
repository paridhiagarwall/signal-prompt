# Architecture — SignalPrompt

```mermaid
flowchart TB
    Browser["Browser<br/>Next.js 16 App Router (Client Components)<br/>Zustand, Tailwind v4, shadcn/ui"]

    subgraph Server["Next.js Server (Server Actions / Route Handlers)"]
        Gen["Generation engine<br/>src/lib/ai/generate.ts"]
        Quota["Quota enforcement<br/>src/lib/usage.ts"]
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

    Razorpay["Razorpay<br/>Standard Checkout (one-time charge)"]
    PayHandler <-->|KEY_SECRET server-only| Razorpay

    LocalStorage["Browser localStorage<br/>(guest / demo mode, no env vars)"]
    Browser -.no Supabase configured.-> LocalStorage
```
