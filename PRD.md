# Product Requirements Document — SignalPrompt

**Status:** Live product. Describes current functional requirements and user flows, not a future spec.

## 1. Product vision

A multimodal workspace that turns scattered input — voice, transcripts, screenshots, documents, rough ideas — into a structured, editable prompt, matched to whichever AI model it will run on.

## 2. User stories

- As a **guest**, I can generate a prompt with zero signup, in demo mode, saved to my browser only.
- As a **Free user**, I get a 17-day trial with 2 generations/day, and my prompts/preferences sync across devices.
- As a **Pro/Ultimate user**, I pay once via Razorpay and get a 30-day window with a higher generation limit, starting immediately.
- As a **BYOK user**, I save my own provider key in Settings so my usage never counts against the shared quota.
- As a **new signup**, I land on `/app/welcome` to choose Free or pay before reaching the app, unless my account is already 5+ minutes old.

## 3. Functional requirements

| ID | Requirement |
|---|---|
| FR-1 | Accept voice, transcript, screenshot, document, or text input |
| FR-2 | Generate a structured prompt via the shared provider chain (OpenRouter → Ollama Cloud → Anthropic) or the user's BYOK key |
| FR-3 | Let the user pick a target model for the generated prompt, independent of the generation provider |
| FR-4 | Run fully with no env vars configured — demo mode, local storage only |
| FR-5 | Enforce generation quota server-side per plan (`generation_log`, `user_plans`) |
| FR-6 | Never ration a user's own BYOK key |
| FR-7 | On quota exhaustion, show an upgrade prompt — no fallback/demo output, no silent degrade |
| FR-8 | One-time Razorpay charge activates a fresh 30-day window, replacing (not stacking) any existing one |
| FR-9 | Encrypt BYOK keys at rest (AES-256-GCM); decrypt only inside the Server Action calling the provider |
| FR-10 | Enforce all Postgres access via Row Level Security, not app-layer trust |

## 4. Non-functional requirements

- Strict TypeScript, Vitest coverage for prompt engine, templates, AI generation, plans/quota, auth routes, Razorpay signature verification.
- No secret (provider key, Razorpay secret) ever reaches the client.

## 5. Release scope — current

In: Free/Pro/Ultimate plans, BYOK for 9 providers, demo mode, Supabase auth, Razorpay Standard Checkout, India pricing, SEO pages.

Out: recurring subscriptions, international cards, automated paywall-conversion audit.

## 6. Success metrics

- Guest-to-signup conversion on demo mode.
- Trial-to-paid conversion rate (Free → Pro/Ultimate).
- Quota-hit rate vs. upgrade-click rate.

## 7. Open items

- Paywall/conversion-flow audit (planned, not started).
- `/app/welcome` edge-case gap (known, unresolved).
- API key rotation (Razorpay/OpenRouter) pending.

---
*Generated from the current codebase and README on 2026-12-07.*
