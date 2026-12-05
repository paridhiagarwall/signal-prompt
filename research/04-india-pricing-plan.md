# SignalPrompt — India Domestic Pricing & Packaging Plan

**Date:** 2026-12-06
**Status:** Proposal — needs your sign-off before any code/price change ships.
**Niche:** AI prompt-generation tool (turns notes/transcripts/screenshots
into structured, model-adapted prompts) — a narrow utility that complements
general AI assistants (ChatGPT, Claude), not a replacement for them. That
positioning drives every comparison below.

> `./research/01-research.md`, `02-competitive-analysis.md`, and
> `03-feature-analysis.md` don't exist in this repo — this plan is built
> directly from a live codebase audit and live web research instead (see
> Sources). This version anchors strictly on the **Indian domestic market**
> (per the `india-pricing-strategy` skill) rather than converting global/US
> prices, which an earlier draft of this plan (`04-pricing-plan.md`) did —
> that was the wrong method and this supersedes its price points entirely.

---

## 1. Codebase audit — implemented features, usage caps, unit cost drivers

### Every implemented feature (condensed from a full `src/` scan)
- Multimodal prompt generation from 8 source types (notes, transcript, audio/
  screenshot description, document, keywords, existing prompt, imported chat
  session).
- 15 prompt categories, each with its own generation-adaptation profile.
- Adaptation for 10 target-model providers (what the prompt is *written
  for* — this never calls that model, it's an instruction to the generator).
- 12 ready-made templates.
- Saved prompt library organized into projects (with auto-injected
  remembered facts per project).
- Full version history on every edit, with restore.
- Teams: create/invite/manage — groundwork only, nothing is actually shared
  with a team yet.
- Local-only mode (no account): same UI, demo-mode generation, `localStorage`
  — a genuine $0-cost fallback, not a marketing freemium tier.

### Usage caps (what's gated today)
Only one real gate exists: **AI generation count**, enforced server-side
(`generation_log` + `user_plans` tables, checked before every shared-key
call). Everything else listed above is open to every signed-in user
regardless of plan — including the pricing copy's own claims about version
history and template access, which currently aren't actually enforced. §4
below fixes that.

### Unit cost drivers
| Driver | Cost shape | Notes |
|---|---|---|
| **AI generation (shared key)** | Variable, per call | The only meaningful variable cost. Every call targets a fixed model via OpenRouter regardless of which "target model" the user picked. Input capped at 24,000 characters (~6,000 tokens). |
| BYOK generation (user's own key) | **$0 to this deployment** | Never rationed — the thing that protects margin at scale |
| Supabase (Postgres + Auth + RLS) | Fixed/low at current scale | No media storage, no transcription/vision processing billed |
| Razorpay | ~2% per successful payment (standard India UPI/card rate) | Not currently modeled into price — confirm actual negotiated rate |
| Vercel hosting | Fixed, traffic-scaled | Not per-user |
| SMS/WhatsApp API | **N/A** | Not used anywhere in this codebase |
| Seats | **N/A** | No per-seat billing model; teams are unpriced groundwork |

**Estimated real cost per shared-key generation: $0.01–$0.05** (≈₹0.90–₹4.40
at ~₹88/$1), from Claude Sonnet-class list pricing against the input cap.
**This is an estimate from list pricing, not measured spend — see §7.**
Every margin number in §5 depends on it.

---

## 2. Indian domestic competitor & benchmark pricing

| Product | India price (INR/month) | Why it matters here |
|---|---|---|
| **ChatGPT Go** (OpenAI's cheap India tier) | **₹399**, GST-inclusive | The entry-level "real AI subscription" price floor in India |
| **Cursor Start** (India-only AI coding plan) | **₹649**, UPI/card | Closest real analog: a narrow, prosumer AI *tool* with an India-specific cheap tier — not a general assistant |
| ChatGPT Plus | ₹1,999, GST-inclusive, no annual option | Full AI-assistant price ceiling to stay well under |
| Claude Pro | ₹1,999–2,399 (sources disagree on exact figure/term) | Same ceiling role as ChatGPT Plus |
| Claude Max | ₹11,999–19,900+ | Not a relevant anchor — power-user tier of a different product class |
| Zoho CRM Standard | ₹800–1,300/user | B2B SMB tool, per-seat — different buyer, general "Indian SaaS floor" only |
| Freshsales Growth | ₹999/user | Same caveat as Zoho |
| General Indian per-user AI-tool range (business use) | ₹270–3,500/month | Wide, low-confidence, directional only |

**Reading:** SignalPrompt's closest real comparable is **Cursor Start
(₹649)**, with **ChatGPT Go (₹399)** as the floor for "a real subscription,
not a token top-up." ₹49/₹99 (the current price) is below either — not a
deliberate sachet price, just underpriced.

*(Caveat: most figures are from launch-coverage/reseller pages, not
first-party pricing pages confirmed today. Verify on openai.com, claude.ai,
and cursor.com before locking anything in.)*

---

## 3. Domestic-first INR pricing structure

### Monthly tiers
Canonical Indian psychological endings, GST-inclusive display (B2C default —
matches how ChatGPT already shows its India price):

| Plan | Price/month | Generations | Positioning |
|---|---|---|---|
| **Free** | ₹0 | 2/day, 17-day trial | Evaluation, no card needed |
| **Pro** | **₹199** | 60/month | Sachet tier, below ChatGPT Go |
| **Ultimate** | **₹499** | 150/month | At the low end of Cursor Start — still a narrow-utility price |

### Annual billing (25% discount, per the skill's 20–35% guidance)
| Plan | Monthly × 12 | Annual price | Effective monthly | Discount |
|---|---|---|---|---|
| Pro | ₹2,388 | **₹1,799** | ₹150/mo | 24.7% |
| Ultimate | ₹5,988 | **₹4,499** | ₹375/mo | 24.9% |

Annual prepays the same monthly generation allowance for 12 months — it's a
cash-flow/retention lever, not a usage change. Note: because the user pays
less per month, **gross margin per generation is correspondingly lower on
annual plans** — factor that into §5's margin math if annual volume is
material.

**Current implementation gap:** Razorpay Standard Checkout today only
supports a one-time charge (see `src/lib/razorpay.ts`) — there is no real
recurring billing yet for either monthly or annual. Shipping annual pricing
as presented here requires either (a) a one-time ₹1,799/₹4,499 charge that
manually activates a 365-day window (same pattern as the existing 30-day
one-time charge, just longer), which is buildable with current
infrastructure, or (b) Razorpay Subscriptions API for true auto-renewal,
which is separate, larger work. Recommend (a) for now.

### GST breakdown (18%, back-calculated from GST-inclusive price)
| Plan | Inclusive price | Base price | GST (18%) |
|---|---|---|---|
| Pro (monthly) | ₹199.00 | ₹168.64 | ₹30.36 |
| Pro (annual) | ₹1,799.00 | ₹1,524.58 | ₹274.42 |
| Ultimate (monthly) | ₹499.00 | ₹422.88 | ₹76.12 |
| Ultimate (annual) | ₹4,499.00 | ₹3,812.71 | ₹686.29 |

Display GST-inclusive at checkout (consumer/individual buyer, not a B2B
GSTIN flow) — no UI change needed, Razorpay's modal already shows one
all-in number.

### UPI AutoPay
Every figure above is far below the ₹15,000 mandate threshold that triggers
additional factor authentication — no friction risk if/when this moves from
one-time charges to real recurring UPI AutoPay billing.

---

## 4. Feature-gating matrix (complete, self-contained)

| Feature | Free (17-day trial) | Pro | Ultimate |
|---|---|---|---|
| **AI generations** *(already real)* | 2/day | 60/month | 150/month |
| **Sources per prompt** *(new gate)* | 3 max | 10 max | Unlimited |
| **Prompt version history** *(new gate)* | Last 3 versions, view-only | Full history + restore | Full history + restore |
| **Templates** *(new gate)* | 6 starter templates | All 12 | All 12 |
| **Prompt categories** *(new gate)* | 6 core categories | All 15 | All 15 |
| BYOK (bring your own key) | ✅ all plans | ✅ | ✅ |
| Projects & saved library | ✅ all plans | ✅ | ✅ |
| Teams (groundwork) | ✅ all plans | ✅ | ✅ |

**Existing data:** a Free user who already has more than 3 saved versions or
used more than 3 sources on an old prompt keeps seeing that data read-only —
gates apply going forward only, no retroactive hiding or deletion.

**Deliberately not gated:** BYOK (gating it would be self-defeating — it's
the thing that costs this deployment nothing, you want more of it, not
less), projects, and teams (retention features, not scarce resources).

---

## 5. Margin check against real infra/API costs

Using §1's $0.01–0.05/generation estimate (≈₹0.90–₹4.40, midpoint ≈₹2.65):

| Plan | Base revenue (ex-GST) | Gens/mo | COGS @ avg | COGS @ worst-case | Margin @ avg | Margin @ worst-case |
|---|---|---|---|---|---|---|
| Pro (monthly) | ₹168.64 | 60 | ₹159 | ₹264 | **~6%** | **−57%** |
| Ultimate (monthly) | ₹422.88 | 150 | ₹398 | ₹660 | **~6%** | **−56%** |

**This is the uncomfortable, honest number.** Even at average estimated
cost, margin is razor-thin before Razorpay's ~2% fee. At worst-case cost
(every generation maxing the input/output), both plans lose money. Two
explicit, undecided options:

- **(a) Lower the generation counts** (e.g. Pro 40, Ultimate 100) at the
  same price — safer COGS, less "value" per rupee advertised.
- **(b) Raise the price slightly** (e.g. Pro ₹249, Ultimate ₹599) at the
  same generation counts — trades some sachet-cheapness for margin safety.

**Do not lock generation counts until §7's real cost-per-generation number
replaces this list-price estimate** — the whole table shifts depending on
where in the $0.01–0.05 range actual spend lands.

---

## 6. Free-to-paid upgrade triggers

1. **Hit the generation limit** — already built (the "Plan limit reached"
   card). No change needed.
2. **Hit the source-count cap** (4th source on Free) — inline nudge at the
   source-add action: "Add up to 10 sources on Pro."
3. **Try to view/restore a 4th-oldest version** on Free — nudge at the
   version-history list's cutoff: "Full version history is on Pro."
4. **Pick a template outside the 6 Free ones** — show it grayed out with a
   "Pro" badge in the gallery, not hidden (visible-but-locked drives
   upgrades better than invisible).
5. **Pick a category outside the 6 Free ones** — same pattern: visible,
   disabled, tooltip-explained.
6. **Trial day 14–16** (3 days before the 17-day trial ends) — one soft nudge
   via the existing trial-days-left banner, before it blocks hard at zero.

---

## 7. Assumptions to validate before locking this in

1. **Real ₹/generation from actual OpenRouter billing**, not the list-price
   estimate — highest-priority validation, determines whether §5's
   generation counts are safe.
2. **Willingness to pay at ₹199/₹499** — untested with real Indian users.
   A quick Van Westendorp pass (4 questions) is cheap insurance.
3. **Razorpay's actual fee** on these amounts — confirm the merchant
   account's negotiated rate, fold into §5.
4. **GSTIN/invoicing registration status** — a legal/accounting question
   that blocks displaying "inclusive of GST" honestly if unregistered at
   this revenue scale.
5. **Current trial→paid conversion rate** at ₹49/₹99 — if it's already very
   low even near-zero price, the problem may be activation/value, not
   price, and raising price alone won't fix it. Pull the real number first.
6. Existing payers keep their current one-time 30-day window at the price
   they paid — no grandfathering problem, since nothing auto-renews yet.

---

## Sources

- [Claude India pricing 2026: the ₹2000 Pro plan is 24% over US list](https://dev.to/mr_manushukla/claude-india-pricing-2026-the-2000-pro-plan-is-24-over-us-list-5-after-gst-4i7l)
- [Claude Rolls Out India Pricing — Anthropic](https://inc42.com/buzz/claude-rolls-out-india-pricing-as-anthropic-bets-big-on-its-second-largest-market/)
- [Cursor Introduces Cursor Start Plan For India Starting At Rs. 649/Month](https://officechai.com/ai/cursor-introduces-cursor-start-plan-for-india-starting-at-rs-649-month/)
- [OpenAI brings ChatGPT local pricing to India](https://www.croma.com/unboxed/openai-brings-chatgpt-local-pricing-to-india)
- [ChatGPT Plus, Pro Prices Increased in India](https://www.republicworld.com/tech/chatgpt-plus-pro-prices-increased-in-india-heres-how-much-more-you-have-to-pay-now)
- [Zoho CRM Pricing India 2026: Verified INR](https://codroiditlabs.com/zoho-crm-pricing-india/)
- [Zoho CRM vs Freshsales India](https://aaxonix.com/resources/zoho-crm-vs-freshsales-india/)
- [Vellum AI Pricing in 2026](https://www.activepieces.com/blog/vellum-ai-pricing-in-2026-by-seats-usage-and-tokens) — global dev-tool anchor (PromptLayer/Vellum $49/mo), kept for context only, not used for INR figures
- [AI Pricing Cheat Sheet: ChatGPT, Claude, Gemini | eWeek](https://www.eweek.com/news/ai-pricing-cheat-sheet-2026/) — global anchor, context only
