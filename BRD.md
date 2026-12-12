# Business Requirements Document — SignalPrompt

**Status:** Live product. This document describes requirements as already implemented, for reference and onboarding, not a future spec.

## 1. Business objective

Convert people who need AI prompts into paying Pro/Ultimate subscribers, while keeping the guest and Free tiers cheap to run. Revenue comes from Razorpay Subscriptions (monthly/annual, auto-renewing); cost is controlled by a server-side generation quota that a user's own BYOK key bypasses entirely, so power users cost the business nothing.

## 2. Current state (the problem)

People who want to use AI models well lose time writing prompts from scratch. They copy-paste context by hand and re-explain the same background across tools. No single workspace takes raw, messy input — voice notes, meeting transcripts, screenshots, documents, rough ideas — and turns it into a structured, editable prompt matched to the model it will run on (Claude, Claude Code, ChatGPT, Llama, Ollama, or other).

## 3. Stakeholders (user segments)

- **Guest user** — tries the product with no signup, using local demo-mode generation saved to `localStorage`.
- **Signed-in user (Free)** — gets a 17-day trial, 2 generations/day, cloud-synced prompts and preferences via Supabase.
- **Paying user (Pro / Ultimate)** — subscribes via Razorpay (monthly or annual, auto-renewing) for a higher generation limit; cancels anytime, no proration.
- **Power user (BYOK)** — brings their own API key for any of 9 supported providers, bypassing the shared-provider quota entirely.

## 4. Scope

**In:**
- Accepts multimodal input: voice, transcripts, screenshots, documents, free text.
- Generates a structured prompt via a configurable generation provider (OpenRouter → Ollama Cloud → Anthropic, first one configured; or the user's own BYOK key).
- Lets the user pick a **target model** the generated prompt is written for, independent of which provider generated it.
- Runs fully without any environment configuration: every feature degrades to a local, unauthenticated demo mode.
- Enforces usage quota server-side per plan; a user's own BYOK key is never rationed.
- Handles billing as a Razorpay Subscription — auto-renews each cycle until the user cancels; cancelling rides out the already-paid period, no proration.
- Routes every new signup through `/app/welcome` to choose Free or pay immediately, before reaching their real destination.
- Organic acquisition via statically generated, crawlable pages per template and per supported AI provider, plus `llms.txt` for AI-answer-engine citation — a lower-cost-of-acquisition channel than paid ads.

**Out:**
- No fallback demo output when a paid user's quota is exhausted — hitting the limit shows an upgrade prompt, not a degraded result.
- No rationing of a user's own BYOK key — it costs the deployment nothing, so quota logic does not apply to it.

## 5. Cost-benefit (pricing)

| Plan | Price | Limit |
|---|---|---|
| Free | ₹0 | 2 generations/day, 17-day trial |
| Pro | ₹199/mo (₹1,799/yr) | 60 generations / 30 days |
| Ultimate | ₹499/mo (₹4,499/yr) | 150 generations / 30 days |

Each plan's price funds its own generation quota; BYOK users pay nothing and cost the deployment nothing, so they carry no quota limit.

## 6. Risks

- **International cards are blocked by Razorpay account eligibility (business type)** — not a code gap, a payment-provider policy block. Until the business type is upgraded or PayPal is linked for international collection (not started), international customers cannot pay by card.

## 7. Success criteria

- A user with zero configuration can generate a usable prompt (demo mode).
- A signed-in user's quota and plan state are always correct server-side — no client-trusted limit.
- A paying user's window starts immediately on payment and never silently stacks.

## Appendix: functional requirements (as built)

| Area | Requirement |
|---|---|
| Auth | Supabase Auth; app stays fully usable as guest without it configured |
| Generation | Multi-provider fallback chain for shared key; independent BYOK path per user |
| Quota | Enforced server-side via `generation_log` + `user_plans`; `src/lib/usage.ts` |
| Feature gating | Free capped at 3 sources/prompt (server), 6/15 categories (server), 6/12 templates and last-3 version history (UI only) — tiers the product beyond raw generation count |
| Billing | `src/lib/plans.ts` is single source of truth for prices/limits/copy; Razorpay Subscriptions (auto-renewing) |
| Security | BYOK keys AES-256-GCM encrypted at rest, decrypted only inside the Server Action calling the provider |
| Data | Supabase Postgres with Row Level Security; schema in `supabase/migrations/` |

---
*Generated from the current codebase and README on 2026-12-12. Source of truth for any conflict: the code itself.*
