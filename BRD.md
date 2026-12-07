# Business Requirements Document — SignalPrompt

**Status:** Live product. This document describes requirements as already implemented, for reference and onboarding, not a future spec.

## 1. Purpose

SignalPrompt turns scattered, unstructured input — voice notes, meeting transcripts, screenshots, documents, rough ideas — into a structured, editable AI prompt, targeted at a specific AI model (Claude, Claude Code, ChatGPT, Llama, Ollama, or other).

## 2. Problem statement

People who want to use AI models well lose time and quality writing prompts from scratch, copy-pasting context by hand, and re-explaining the same background across tools. There is no single workspace that takes raw, messy input and turns it into a prompt matched to the model it will run on.

## 3. Target users

- **Guest user** — tries the product with no signup, using local demo-mode generation saved to `localStorage`.
- **Signed-in user (Free)** — gets a 17-day trial, 2 generations/day, cloud-synced prompts and preferences via Supabase.
- **Paying user (Pro / Ultimate)** — pays a one-time charge via Razorpay for a 30-day usage window with a higher daily/monthly generation limit.
- **Power user (BYOK)** — brings their own API key for any of 9 supported providers, bypassing the shared-provider quota entirely.

## 4. Scope — what the product does

- Accepts multimodal input: voice, transcripts, screenshots, documents, free text.
- Generates a structured prompt via a configurable generation provider (OpenRouter → Ollama Cloud → Anthropic, first one configured; or the user's own BYOK key).
- Lets the user pick a **target model** the generated prompt is written for, independent of which provider generated it.
- Runs fully without any environment configuration: every feature degrades to a local, unauthenticated demo mode.
- Enforces usage quota server-side per plan; a user's own BYOK key is never rationed.
- Handles billing as a manual one-time Razorpay charge, not a recurring subscription — there is no auto-renewal to manage or cancel.
- Routes every new signup through `/app/welcome` to choose Free or pay immediately, before reaching their real destination.

## 5. Out of scope (explicit product decisions)

- No recurring/subscription billing — Razorpay Standard Checkout only, by design.
- No fallback demo output when a paid user's quota is exhausted — hitting the limit shows an upgrade prompt, not a degraded result.
- No rationing of a user's own BYOK key — it costs the deployment nothing, so quota logic does not apply to it.

## 6. Functional requirements (as built)

| Area | Requirement |
|---|---|
| Auth | Supabase Auth; app stays fully usable as guest without it configured |
| Generation | Multi-provider fallback chain for shared key; independent BYOK path per user |
| Quota | Enforced server-side via `generation_log` + `user_plans`; `src/lib/usage.ts` |
| Billing | `src/lib/plans.ts` is single source of truth for prices/limits/copy; Razorpay Standard Checkout |
| Security | BYOK keys AES-256-GCM encrypted at rest, decrypted only inside the Server Action calling the provider |
| Data | Supabase Postgres with Row Level Security; schema in `supabase/migrations/` |

## 7. Plans (current pricing)

| Plan | Price | Limit |
|---|---|---|
| Free | ₹0 | 2 generations/day, 17-day trial |
| Pro | ₹199/mo (₹1,799/yr) | 60 generations / 30 days |
| Ultimate | ₹499/mo (₹4,499/yr) | 150 generations / 30 days |

## 8. Success criteria

- A user with zero configuration can generate a usable prompt (demo mode).
- A signed-in user's quota and plan state are always correct server-side — no client-trusted limit.
- A paying user's window starts immediately on payment and never silently stacks.

## 9. Known gaps (tracked, not hidden)

- No real recurring billing yet.
- International cards currently off.
- One remaining `/app/welcome` edge-case gap.
- Paywall/conversion-flow audit not yet done.

---
*Generated from the current codebase and README on 2026-12-07. Source of truth for any conflict: the code itself.*
