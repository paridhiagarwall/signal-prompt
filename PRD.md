# Product Requirements Document — SignalPrompt

**Status:** Live product. Describes current functional requirements and user flows, not a future spec.

## 1. Problem

People who want to use AI models well lose time hand-writing prompts from scratch. They re-explain the same scattered context — voice notes, transcripts, screenshots, documents, rough ideas — across tools, with no single workspace that turns raw input into a prompt matched to the model it will run on.

## 2. Goal

Turn any raw input into a structured, editable prompt matched to the user's chosen target model, usable immediately with zero signup required.

## 3. Non-goals

- International card payments (blocked by Razorpay business-type eligibility, not a code gap — PayPal linking for international collection would be a separate integration, not started).
- Ongoing/automated paywall-conversion-rate tooling (analytics dashboards, A/B testing infra) — a one-time manual paywall/conversion-flow audit was already done and closed, see §7.

## 4. Requirements

| ID | Requirement |
|---|---|
| FR-1 | Accept voice, transcript, screenshot, document, or text input |
| FR-2 | Generate a structured prompt via the shared provider chain (OpenRouter → Ollama Cloud → Anthropic) or the user's BYOK key |
| FR-3 | Let the user pick a target model for the generated prompt, independent of the generation provider |
| FR-4 | Run fully with no env vars configured — demo mode, local storage only |
| FR-5 | Enforce generation quota server-side per plan (`generation_log`, `user_plans`) |
| FR-6 | Never ration a user's own BYOK key |
| FR-7 | On quota exhaustion, show an upgrade prompt — no fallback/demo output, no silent degrade |
| FR-8 | Razorpay Subscription (monthly or annual) activates the plan and auto-renews each cycle until cancelled; switching plan/cycle replaces the subscription immediately, not stacking |
| FR-9 | Encrypt BYOK keys at rest (AES-256-GCM); decrypt only inside the Server Action calling the provider |
| FR-10 | Enforce all Postgres access via Row Level Security, not app-layer trust |
| FR-11 | Serve a statically generated, crawlable detail page at `/templates/[slug]` for every template and `/for/[provider]` for every supported AI provider, each with unique metadata and schema.org markup |
| FR-12 | Serve `robots.txt`, `sitemap.xml`, and a plain-text `llms.txt` summary so search engines and AI answer engines can discover and accurately cite the product, its templates, and its pricing |
| FR-13 | Enforce a per-plan max source-attachment count per prompt server-side (Free 3, Pro 10, Ultimate unlimited) — a real AI-provider-cost boundary |
| FR-14 | Restrict Free to 6 of 15 prompt categories server-side, and 6 of 12 templates / a prompt's last 3 saved versions in the UI only (no cost or security boundary on the latter two) |
| FR-15 | Before switching plan or billing cycle mid-window, show a confirmation naming the days left on the current plan and stating the remaining time is not refunded or carried over |

## 5. User stories / flows

- As a **guest**, I can generate a prompt with zero signup, in demo mode, saved to my browser only.
- As a **Free user**, I get a 17-day trial with 2 generations/day, and my prompts/preferences sync across devices.
- As a **Pro/Ultimate user**, I subscribe via Razorpay (monthly or annual, auto-renewing) and get a higher generation limit, starting immediately; I can cancel anytime, no proration.
- As a **BYOK user**, I save my own provider key in Settings so my usage never counts against the shared quota.
- As a **new signup**, I land on `/app/welcome` to choose Free or pay before reaching the app, unless my account is already 5+ minutes old.

## 6. Success metrics

- Guest-to-signup conversion on demo mode.
- Trial-to-paid conversion rate (Free → Pro/Ultimate).
- Quota-hit rate vs. upgrade-click rate.

## 7. Open questions

- International cards: blocked by Razorpay account eligibility; linking PayPal for international collection not started.
- `.claude/`/`skills-lock.json` repo hygiene, paywall/conversion-flow audit, `/app/welcome` edge case, and key rotation are all resolved — see README's own history for detail.

## Appendix: non-functional requirements

- Strict TypeScript, Vitest coverage for prompt engine, templates, AI generation, plans/quota, auth routes, Razorpay signature verification.
- No secret (provider key, Razorpay secret) ever reaches the client.

---
*Generated from the current codebase and README on 2026-12-12.*
