# SignalPrompt — Finalized Pricing & Packaging Plan

**Date:** 2026-12-06
**Status:** Proposal — needs your sign-off before any code/price change ships.

> Note: `./research/01-research.md`, `02-competitive-analysis.md`, and
> `03-feature-analysis.md` referenced in the brief don't exist in this repo.
> This plan was built directly from (1) a full codebase audit and (2) live
> web research on competitor pricing — see Sources at the end. If those
> research files exist elsewhere, re-run this with them included.

---

## 1. Codebase audit — what's actually built, and what it costs to run

### Core feature set (every signed-in or guest user)
- Multimodal prompt generation from 8 source types: notes, transcript, audio
  (manual description — no transcription provider wired up), screenshot
  (manual description — no vision provider), document, keywords, existing
  prompt, imported chat session (`conversations.json` / generic JSON / plain
  text).
- 15 prompt categories (incl. Chatbot, Voicebot, Writing assistant, Code
  assistant), each with its own role/instructions/deliverables adaptation
  profile.
- Target-model adaptation for 10 providers (what the generated prompt is
  *written for* — Claude, Claude Code, ChatGPT, Llama, Gemini, Mistral,
  DeepSeek, Grok, Qwen, Ollama).
- 12 ready-made templates.
- Saved prompt library, organized into projects; projects carry remembered
  "facts" auto-injected into every generation in that project.
- Full version history on every edit (DB trigger), with restore.
- Teams: create/invite/manage members — **groundwork only**, nothing is
  actually shared with a team yet (no shared projects/prompts).
- Local-only mode (no Supabase configured): same UI, `localStorage`, no
  account — a genuinely free, foreverusable fallback tier that costs nothing
  to run (no server-side generation, demo-mode only).

### The thing that actually costs money: AI generation
- **Shared key** (`OPENROUTER_API_KEY`, this deployment's own key): every
  signed-in user without their own key generates against it. Every call
  targets a fixed model (`anthropic/claude-sonnet-5.5` via OpenRouter),
  **regardless of which "target model" the user picked** for prompt
  adaptation — target model is just an instruction to the generator, not a
  different model being called.
- **BYOK** (9 providers, user's own key): costs this deployment **nothing**,
  never rationed.
- Input is capped at 24,000 characters (~6,000 tokens) combined source
  material; typical system+user prompt overhead is modest.

**Estimated real cost per shared-key generation**, using Claude Sonnet-class
list pricing (~$3/M input tokens, ~$15/M output tokens) and the app's own
input cap: **roughly $0.01–$0.05 per generation**, worst case near $0.05 for
a maxed-out input with a long output. *(This is the single most important
number in this plan and the one you should verify first — see §6.)*

### Current plan structure (as shipped)
| Plan | Price | Generation limit | What's actually gated |
|---|---|---|---|
| Free | ₹0 | 2/day, 17-day trial | Only the generation count |
| Pro | ₹49 (one-time, not recurring) | 70 / 30 days | Only the generation count |
| Ultimate | ₹99 (one-time, not recurring) | 120 / 30 days | Only the generation count |

**Everything else the pricing/billing copy claims as Pro/Ultimate-only**
("Saved prompt versions & history", "Priority template updates", "Larger
multi-source context per prompt", "Early access to new categories") **is
available to every user today, free trial included.** That's a real gap —
addressed in §4.

### Other cost drivers
- **Supabase** (Postgres + Auth + RLS): fixed/low at current scale — no
  storage-heavy data (no media uploads, no transcription/vision processing).
- **Razorpay**: ~2% transaction fee per successful payment (standard
  India UPI/card rate) — not currently modeled into the price.
- **Vercel hosting**: fixed, scales with traffic, not with any single user's
  usage.

### The unit-economics problem
At **₹49 (≈$0.56) for 70 generations**, if even a modest share of those 70
generations cost $0.02–0.05 each in real API spend, **a single fully-used
Pro subscriber can cost this deployment more in API fees than they paid** —
before Razorpay's cut. Ultimate is worse in absolute terms (120 generations
for ₹99/≈$1.12). This is the textbook "ultra-low pricing trap" the pricing
skill warns against: it creates signups that look like traction but can't
sustain the product, and makes raising the price later far harder than
starting at a defensible number.

---

## 2. Competitive & market research

| Reference point | Price | Notes |
|---|---|---|
| ChatGPT Plus | $20/mo | No annual option; $8/mo "Go" tier exists below it |
| Claude Pro | $20/mo | Has an annual discount option |
| ChatGPT Pro / Claude Max | $100–$200/mo | Power-user tier |
| Typical prompt-tool freemium pattern (Promptify.Pro, PrompTessor, Promplty, Promptimize) | Free tier (often 5 req/day) → **$10–$50/mo** paid tier → custom enterprise | Consistent pattern across ~6 tools surveyed |
| Dev-facing prompt-ops platforms (PromptLayer, Vellum) | Free → **$49/mo** → $500/mo (team) | Different audience (engineering teams), useful upper anchor |

**Takeaway:** every real comparable — from consumer AI subscriptions to
prompt-specific tools to dev-facing platforms — lands in the **$10–50/mo**
band for its first paid tier. SignalPrompt's ₹49 (**$0.56**) and ₹99
(**$1.12**) are **10–40x below every data point found**, not a deliberate
India-first discount — PPP-adjusted India SaaS pricing for this segment
typically runs ₹300–₹1,500/mo, not ₹49–99.

*(Caveat, stated plainly: web sources are mixed-quality aggregators dated
May–November 2026, not first-party pricing pages in every case — directional
signal, not a precise benchmark. See Sources.)*

---

## 3. Recommended pricing model

**Model: Tiered, usage-based on a single value metric — AI generations.**

This is already the right metric (don't change it): it scales with value
(more generations = more of the core thing being paid for), it's the actual
cost driver (so price and cost move together), and it's already enforced
server-side, so it's hard to game. The problem isn't the *metric* — it's
the *price points* and the fact that only one of the four advertised value
dimensions is real.

**Recommended new tiers** (India-first INR pricing, positioned clearly below
the $20/mo general AI-subscription anchor since SignalPrompt is a
complement to those tools, not a replacement):

| Plan | Price | Generations | Target persona |
|---|---|---|---|
| **Free** | ₹0 | 2/day, 17-day trial (unchanged) | Anyone evaluating the product |
| **Pro** | **₹399/month** (~$4.50) | 100/month | Individual who writes prompts a few times a week — freelancers, indie builders, students |
| **Ultimate** | **₹799/month** (~$9) | 300/month | Daily power user, small-team lead who generates constantly |

This keeps the *shape* of the existing two-tier paid structure (good
decision already made — don't add a third paid tier yet, there's no
evidence of demand for one) but moves the price points into the band every
comparable actually occupies, while still undercutting ChatGPT Plus/Claude
Pro by 2–5x (appropriate, since this is a narrower, complementary tool, not
a general AI assistant).

**Per the pricing skill's own first-price guidance** ("pick a price you can
learn from, not a precision instrument"): these numbers are a confident bet
grounded in real comparables, not a guarantee. Ship them, watch conversion
and churn for 2–4 weeks, and be ready to move ±20% in either direction based
on real signal — see §6.

---

## 4. Feature-gating matrix — codebase features mapped to tiers

This is the list you asked to finalize. Confirm or edit before any of it is
built — items 2–5 are **net-new engineering work**, not configuration.

| Feature | Free (17-day trial) | Pro | Ultimate |
|---|---|---|---|
| **1. AI generations** *(already real)* | 2/day | 100/month | 300/month |
| **2. Sources per prompt** *(new gate)* | 3 max | 10 max | Unlimited |
| **3. Prompt version history** *(new gate)* | Last 3 versions, view-only | Full history + restore | Full history + restore |
| **4. Templates** *(new gate)* | 6 starter templates | All 12 | All 12 |
| **5. Prompt categories** *(new gate)* | 6 core categories | All 15 | All 15 |
| BYOK (bring your own key) | ✅ all plans | ✅ | ✅ |
| Projects & saved library | ✅ all plans | ✅ | ✅ |
| Teams (create/invite — groundwork only) | ✅ all plans | ✅ | ✅ |

**Existing-data rule (per your decision):** a Free user who already has more
than 3 saved versions, or used more than 3 sources in an old saved prompt,
**keeps seeing that data read-only** — the gate only applies going forward
to *new* generations/versions. No retroactive data loss or hiding.

**Not gated, deliberately:** BYOK, projects, and teams stay open to every
plan. Gating BYOK would be self-defeating (it's the thing that protects your
margin — users who bring their own key cost you nothing, you want *more*
BYOK usage, not less). Projects and teams are retention/stickiness features,
not scarce resources — gating them would hurt activation without protecting
any real cost.

---

## 5. Free-to-paid upgrade triggers

Surface the upgrade prompt at the moment of real friction, not before:

1. **Hit the daily/period generation limit** — already built (`BlockedState`
   in `generation.ts`, the "Plan limit reached" card). No change needed.
2. **Hit the new source-count cap** (adding a 4th source on Free) — show
   "Add up to 10 sources on Pro" inline at the source-add action, not a
   separate interstitial.
3. **Try to restore/view a 4th-oldest version** on Free — show "Full version
   history is on Pro" at the version-history list's cutoff point.
4. **Pick a template outside the 6 Free ones** — show it in the gallery
   grayed out with a "Pro" badge, not hidden entirely (discoverability
   without access is a proven upgrade driver — don't hide what you're
   selling).
5. **Pick a category outside the 6 Free ones** — same pattern: visible in
   the grouped select, disabled with a tooltip, not removed from the list.
6. **Trial day 14/15/16** (3 days before the 17-day trial ends) — one soft
   in-app nudge via the existing trial-days-left banner's copy, before it
   hits zero and blocks hard.

---

## 6. Key assumptions to validate before (or immediately after) shipping

Ranked by how much they could change this plan if wrong:

1. **Real $/generation.** The $0.01–0.05 estimate in §1 is a calculation
   from list pricing, not measured spend. Pull actual OpenRouter billing
   data for the last 30 days of shared-key generations and divide by
   generation count. If real cost is higher than estimated, Pro/Ultimate's
   generation counts (not necessarily the price) may need to come down.
2. **Willingness to pay at the new price.** Nobody has been asked "would you
   pay ₹399/month for this." Run a quick Van Westendorp survey (4 questions,
   see the pricing skill's reference) with existing users before or shortly
   after the price change, not instead of shipping it.
3. **Conversion rate at ₹49/₹99 today.** This plan assumes the current price
   is too low to matter for conversion math — if trial→paid conversion is
   currently very low even at this near-zero price, the problem may be
   value/activation, not price, and raising price alone won't fix it. Pull
   the actual trial→Pro/Ultimate conversion rate before shipping.
4. **Existing payers.** Since plans are one-time 30-day charges (not
   recurring subscriptions), there's no "existing subscriber" to grandfather
   — anyone with an active paid window keeps it at the price they paid until
   it lapses; the new price applies to every purchase (first or repeat)
   from the day it ships. Low-risk rollout, no special migration needed.
5. **The 100/300 generation counts themselves** are a guess at what "a few
   times a week" vs "daily" usage looks like — there's no usage-distribution
   data yet (how many generations does a typical paying user actually make
   per month?). Pull that from `generation_log` once there's a few weeks of
   real paid usage and tighten the limits to match actual behavior.

---

## Sources

- [Vellum AI Pricing in 2026 by Seats, Usage and Tokens](https://www.activepieces.com/blog/vellum-ai-pricing-in-2026-by-seats-usage-and-tokens)
- [Vellum AI pricing 2026: plans, credits, and the real monthly cost](https://www.eesel.ai/blog/vellum-ai-pricing)
- [PromptLayer · Pricing Plans](https://apis.io/plans/promptlayer/promptlayer-plans-pricing/)
- [Best Prompt Engineering Tools in 2026: 8 Compared With Prices](https://promptbuilder.cc/blog/best-prompt-engineering-tools-2026)
- [10 Best Prompt Engineering Tools for Generative AI in 2026](https://clickup.com/blog/prompt-engineering-tools/)
- [AI text prompt generator pricing](https://www.xpay.sh/saas-pricing/ai-text-prompt-generator/)
- [Promptimize AI pricing](https://www.xpay.sh/saas-pricing/promptimize-ai/)
- [Promplty Generated pricing](https://www.xpay.sh/saas-pricing/promplty-generated/)
- [AI Pricing Cheat Sheet: Compare ChatGPT, Claude, Gemini, and More | eWeek](https://www.eweek.com/news/ai-pricing-cheat-sheet-2026/)
- [ChatGPT vs Gemini vs Claude: What AI subscriptions cost now](https://notebookcheck.net/ChatGPT-vs-Gemini-vs-Claude-What-AI-subscriptions-cost-now.1439605.0.html)
