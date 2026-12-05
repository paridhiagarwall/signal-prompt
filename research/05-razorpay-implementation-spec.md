# SignalPrompt — Razorpay & Feature-Gating Implementation Spec

**Date:** 2026-12-06
**Status:** Spec only — no code written yet. Waiting for approval before implementation.
**Based on:** `research/04-india-pricing-plan.md` (Pro ₹199/mo or ₹1,799/yr,
Ultimate ₹499/mo or ₹4,499/yr, feature-gating matrix) + a direct inspection
of the current codebase (schema, auth model, existing Razorpay integration,
feature code paths).

---

## 1. Database schema changes

### What exists today (no change needed)
- `user_plans(user_id PK, plan_id, started_at, expires_at, updated_at)` —
  one row per user, only for an *active* paid plan. No row = implicitly
  Free. **This is the right pattern — plan tier already lives here, not on
  a user table.** Do not add a separate `plan_tier` column anywhere else;
  that would create a second source of truth that can drift from this one.
- `payments(id, user_id, razorpay_order_id, razorpay_payment_id, amount,
  currency, receipt, status, plan_id, created_at, verified_at)`.
- `generation_log(id, user_id, created_at, cost_usd)` — already tracks the
  one real usage gate (generation count/cost).
- Expiry/fallback-to-Free: **already correctly implemented** in
  `src/lib/usage.ts` `getPlanStatus()` — `stillActive = paidPlan &&
  new Date(paidPlan.expires_at) > now`; if not active, `planId` falls back
  to `"free"` and the daily trial window is recomputed from
  `auth.users.created_at`. No new expiry logic needed — only billing-cycle
  *duration* needs to become a variable (see below), the fallback mechanism
  itself is already correct.

### New fields needed

**`user_plans.billing_cycle`** (new column)
```sql
alter table public.user_plans
  add column billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'annual'));
```
Needed because `paidPlanExpiry()` (`src/lib/usage.ts`) currently hardcodes
`PAID_PERIOD_DAYS = 30` from `src/lib/plans.ts` with no concept of a longer
cycle. Must become `paidPlanExpiry(from, cycle)`.

**`payments.billing_cycle`** (new column, nullable)
```sql
alter table public.payments
  add column billing_cycle text check (billing_cycle in ('monthly', 'annual'));
```
Nullable because the existing ad-hoc `/app/payment-test` ₹1 charge has no
plan/cycle at all. Set at order-creation time so `verify-payment` knows
which `paidPlanExpiry()` duration to apply on success — this is the one
piece of state that must survive from "order created" to "payment verified"
for the annual flow to activate the right window length.

### Explicitly NOT adding
- **`gstin`** — no B2B GSTIN input-credit invoicing requirement has been
  stated; SignalPrompt is a B2C/individual product today. Adding it now
  would be unused schema. Revisit only if a team/business-invoicing tier is
  actually requested.
- **`razorpay_payment_id` on `user_plans`** — it's already on `payments`,
  joinable by `user_id` + the time window; duplicating it on `user_plans`
  would be redundant and could drift out of sync on a replace/upgrade.
- **Separate `gst_amount`/`base_amount` columns** — the stored `amount` is
  already the GST-inclusive total actually charged. The 18% breakdown is
  pure arithmetic (`base = amount / 1.18`, `gst = amount - base`) — compute
  it at display time in the Billing page, don't persist a derived value
  that could drift from the formula if the GST rate ever changes.

---

## 2. Razorpay order flow (monthly + annual, with GST)

### `src/lib/plans.ts` changes
- Add `priceRupeesAnnual: number` to `PlanDefinition` (Pro: 1799, Ultimate:
  4499) alongside the existing `priceRupees` (monthly).
- Add `maxSources: number` per plan (Free: 3, Pro: 10, Ultimate:
  `Infinity`) — needed for §3, listed here since it lives in the same file.
- Add `ANNUAL_PERIOD_DAYS = 365` alongside the existing `PAID_PERIOD_DAYS = 30`.
- `paidPlanExpiry(from: Date, cycle: "monthly" | "annual")` — branches on
  `cycle` to add `PAID_PERIOD_DAYS` or `ANNUAL_PERIOD_DAYS`.

### `src/app/api/razorpay/create-order/route.ts` changes
- Accept a new `billingCycle` field in the request body alongside the
  existing `planId`/`amount`/`currency`/`receipt`.
- When `planId` is present (a real plan purchase, not the ad-hoc test
  charge), **ignore the client's `amount` entirely** (already the current,
  correct behavior) and instead derive it from
  `billingCycle === "annual" ? PLANS[planId].priceRupeesAnnual :
  PLANS[planId].priceRupees`, converted via `rupeesToPaise()`.
- Validate `billingCycle` is exactly `"monthly" | "annual"` when `planId`
  is set; default to `"monthly"` if omitted (backward-compatible with any
  existing client code that doesn't send it yet).
- Insert the `payments` row with `billing_cycle: billingCycle ?? null`
  (null for the planless ad-hoc test charge, unchanged).
- GST is **not** a separate line item sent to Razorpay — the single
  `amount` *is* the GST-inclusive price, matching how ChatGPT's own India
  checkout works (one all-in number). No change to the Razorpay order
  payload shape itself, only to which number populates `amount`.

### `src/app/api/razorpay/verify-payment/route.ts` changes
- After the signature check passes, when reading back the `payments` row to
  decide whether to activate a plan, also select `billing_cycle`.
- Change the `user_plans` upsert to call
  `paidPlanExpiry(new Date(), updated.billing_cycle ?? "monthly")` and
  include `billing_cycle: updated.billing_cycle ?? "monthly"` in the upsert
  payload.

### ⚠️ Real gap found: there is no webhook today
The current flow only verifies payment when the **client's browser** calls
`/api/razorpay/verify-payment` after the checkout modal's `handler` fires.
If the browser closes, the network drops, or the tab crashes *after*
Razorpay actually captures the payment but *before* that client-side call
completes, Razorpay has the user's money and SignalPrompt's `payments` row
sits at `status: "created"` forever — the plan never activates and there is
no server-side signal that anything happened.

**Recommended fix (new work, not in the original 4 steps but necessary for
the "duplicate webhook" edge case the brief asks about — there's currently
nothing to duplicate):**
- Add `src/app/api/razorpay/webhook/route.ts` — a genuine Razorpay webhook
  endpoint, configured in the Razorpay Dashboard for `payment.captured` and
  `payment.failed` events.
- Verify the `X-Razorpay-Signature` header independently (HMAC-SHA256 of
  the raw request body with a separate **webhook secret**, distinct from
  the checkout `KEY_SECRET` — Razorpay issues this when a webhook is
  registered).
- On `payment.captured`: look up the `payments` row by
  `razorpay_order_id`, and if its status isn't already `"paid"`, run the
  same activation logic as `verify-payment` (idempotent — see §4).
- This becomes the **source of truth**; the existing client-triggered
  `verify-payment` becomes a fast-path UX optimization (instant "paid"
  state in the UI) rather than the only path.

### Early upgrades / plan changes mid-cycle — explicit policy (no proration)
`user_plans` is upserted with `onConflict: "user_id"`, so **a new purchase
always replaces the existing window with a fresh one starting now** — this
is already the current behavior and the recommendation is to **keep it**,
not add proration. Document it plainly in the UI: before completing a
switch that would discard remaining time on an unexpired plan, show "You
have N days left on [current plan] — switching now replaces that
immediately." (new UI copy, in `PlanBillingSection`/`/app/billing`, not a
schema or backend change).

---

## 3. Feature-gating — exact enforcement points per matrix item

| Matrix item | Where it must be enforced | Why there, specifically |
|---|---|---|
| **Generations** | ✅ already enforced: `src/lib/usage.ts` `checkAndConsumeQuota()`, called from `src/lib/ai/generate-action.ts` | No change |
| **Sources per prompt** (3/10/∞) | **Server-side**, inside `generateWithAI()` (`src/lib/ai/generate.ts`) or `generateWithProviderAction()` (`src/lib/ai/generate-action.ts`), comparing `options.sources.length` against the caller's plan `maxSources` **before** calling the provider. **Client-side too**, in `src/components/app/input-panel.tsx` (the `addSource` call sites at lines 310/360/442) — disable "Add source" past the limit with an inline upgrade nudge. Server check is the real boundary; client check is UX only. |
| **Prompt version history** (last 3 / full) | **UI-layer only, in `src/app/app/history/page.tsx`** where `historyVersions` (from `listPromptVersions()`, `src/lib/prompt-versions-library.ts`) is rendered — truncate the rendered list to the 3 most recent for Free, show "Upgrade to see older versions" below the cutoff. **Deliberately not enforced server-side**: this is a user's own data, already RLS-scoped to them — a client-side bypass would only reveal their *own* old prompt text, not a security issue, just a product one. Adding a server-side RPC/limit here is extra complexity for no real risk reduction; flagging this as a judgment call to confirm, not a given. |
| **Templates** (6 free / all 12) | Add a `tier: "free" \| "pro"` field to each entry in `src/lib/templates.ts` (pick 6 of the 12 existing ids as free — e.g. the most generic ones: `saas-website`, `landing-page`, `generate-prd`, `user-stories`, `build-dashboard`, `research-market`). Enforce in `src/components/templates/templates-browser.tsx` (gray out + "Pro" badge, block the "Use template" action) **and** in `useWorkspaceStore`'s `loadTemplate()` action (`src/store/workspace-store.ts`) — check the caller's plan before actually loading a locked template's content, since the browser UI alone isn't a real boundary (a direct store call would bypass it). |
| **Prompt categories** (6 core / all 15) | Add a `FREE_CATEGORIES` allowlist (6 of the 15 ids in `src/lib/prompt-engine/types.ts`'s `PROMPT_CATEGORIES`) in `src/lib/plans.ts` or `prompt-engine/constants.ts`. Enforce in `src/components/app/config-panel.tsx`'s Category `Select` (disable the locked `SelectItem`s) **and server-side** in `generateWithProviderAction()`/`generateWithAI()` — category directly shapes the system prompt sent to the real paid provider, so a locked category must be rejected server-side the same way the source-count check is, not just hidden in the UI. |

**Design principle applied throughout:** gate at the server boundary
whenever the locked thing affects real AI-provider cost or content (sources,
categories) — client-side-only gates are acceptable only where bypassing
them exposes nothing but the user's own already-visible data (version
history).

---

## 4. Edge cases & testing checklist

### Duplicate webhook / duplicate verification calls
- Razorpay retries webhook delivery on timeout — the webhook handler (§2)
  must be **idempotent**: check `payments.status` before acting; if already
  `"paid"`, return 200 immediately without re-running the `user_plans`
  upsert (re-running it harmlessly resets `started_at` to "now" again,
  which would be wrong — a second delivery must be a true no-op, not just
  "harmless to repeat").
- The existing client-triggered `verify-payment` racing against a webhook
  delivery for the *same* payment: both paths should check `status !==
  "paid"` before upserting `user_plans`, so whichever runs first wins and
  the second is a no-op.

### Failed payments
- Already handled: `razorpay.on("payment.failed")` client-side
  (`src/components/payments/razorpay-checkout-button.tsx`) and the
  signature-mismatch branch in `verify-payment` (marks `status: "failed"`).
- **New with the webhook**: also handle `payment.failed` server-side, for
  the case where the client never calls `verify-payment` at all (tab closed
  mid-failure) — otherwise that `payments` row sits at `"created"` forever
  with no record of the actual failure.

### Expired plans
- Already correctly handled by `getPlanStatus()`'s `stillActive` check —
  test by manually setting a `user_plans.expires_at` to the past in a
  Supabase SQL console and confirming the account falls back to Free (or
  `trialExpired` if the 17-day trial has also passed) on next `/api/plan/status`
  call.

### Annual-then-monthly (or vice versa) mid-cycle
- Buying a shorter/cheaper plan while a longer one is still active
  **discards the remaining time** (§2's no-proration policy) — test this
  explicitly and confirm the UI warning fires before the checkout opens,
  not just logs the behavior silently.

### Local Razorpay test-mode verification steps
Reuse the exact flow already validated this session on `/app/payment-test`:
1. `localhost:3000/app/billing` (once the real checkout buttons use the new
   `billingCycle` param), signed in.
2. Card: `5267 3181 8797 5449`, any future expiry, CVV `123` — **or** UPI →
   "Enter UPI ID" (not QR — test-mode QR uses a fake VPA no real phone can
   scan) → `success@razorpay`.
3. Confirm `payments.status` flips to `"paid"` and `user_plans.expires_at`
   is `now + 30` or `now + 365` days matching the `billing_cycle` chosen.
4. Confirm `/app/billing`'s plan card and the trial-days-left banner both
   reflect the new plan immediately (no stale cache).

---

## Summary — what this spec commits to, pending your approval

1. Two new nullable/defaulted columns (`user_plans.billing_cycle`,
   `payments.billing_cycle`) — no breaking change to existing rows.
2. `plans.ts` gains annual prices, `maxSources`, `FREE_CATEGORIES`, and a
   365-day expiry option.
3. Annual billing ships as a **longer one-time charge** (reusing existing
   infrastructure), not real auto-renewal — matches `04-india-pricing-plan.md`
   §3's recommendation.
4. A genuine Razorpay **webhook** gets added — not originally scoped, but
   necessary for the duplicate/missed-payment edge cases this spec was
   asked to cover; current integration has no server-to-server
   reconciliation at all.
5. Sources and categories get gated **server-side** (real cost/content
   boundary); templates get gated in both the UI and the store action;
   version history gets gated **UI-only** (own-data, not a security
   boundary) — flagged explicitly as a judgment call to confirm.
6. No proration on mid-cycle plan switches — a clear UI warning instead.

**Waiting for your go-ahead before writing any code.**
