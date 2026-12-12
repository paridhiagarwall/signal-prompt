# SignalPrompt

From scattered context to AI-ready instructions. A multimodal prompt-generation
workspace: bring voice notes, meeting transcripts, screenshots, documents, or
rough ideas, pick a target AI model, and get a structured, editable prompt back.

## Docs

- [BRD](BRD.md) — business requirements
- [PRD](PRD.md) — product requirements
- [ARCHITECTURE](ARCHITECTURE.md) — system diagram

## Stack

Next.js 16 (App Router, Turbopack, Cache Components), TypeScript (strict),
Tailwind CSS v4, shadcn/ui (Radix, Nova preset), Lucide icons, Zustand,
Supabase (Auth + Postgres + RLS), OpenRouter / Anthropic / Ollama Cloud (and 6
more via BYOK) as generation providers, Razorpay (Subscriptions, auto-renewing), Vitest.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (prompt engine, templates, AI generation, plans/quota, auth routes, Razorpay signature) |
| `npx next typegen` | Regenerate typed route props after adding/removing routes |

## Environment variables

Nothing is required to run the app — every feature degrades to a local,
unauthenticated, demo-mode equivalent without env vars. Copy `.env.example` to
`.env.local` and fill in what you want to enable.

| Variable | Required | Effect |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | No | Server-side only. This deployment's default shared generation provider — used for every signed-in user who hasn't saved their own BYOK key. Checked first; rationed per the signed-in user's plan (see Plans & billing below). Reports real per-call USD cost via OpenRouter's usage accounting. |
| `OLLAMA_API_KEY` | No | Server-side only. Fallback shared provider, checked if `OPENROUTER_API_KEY` is absent. |
| `ANTHROPIC_API_KEY` | No | Server-side only. Fallback shared provider, checked if neither of the above is set. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Enables accounts and cloud-synced prompts/preferences. Without them, "Sign in" explains accounts aren't configured and the app stays fully usable as a guest, saving to `localStorage`. Both are safe for the browser — access is enforced by Postgres Row Level Security, not by keeping the key secret. |
| `BYOK_ENCRYPTION_KEY` | No | Server-side only. 32-byte key, base64-encoded (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). Enables the "Your own AI provider key" section in Settings — lets a signed-in user save a key for any of 9 providers (Anthropic, OpenAI, Google, OpenRouter, Groq, Ollama Cloud, Mistral, DeepSeek, xAI), one per provider, AES-256-GCM encrypted at rest. Requires Supabase to also be configured. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | No | Server-side only. Enables real payments for the Pro/Ultimate plans. `KEY_SECRET` never reaches the client. |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | No | Same value as `RAZORPAY_KEY_ID` — needed client-side to open the checkout modal. Safe to expose (it's a publishable id, not a secret). |
| `RAZORPAY_PLAN_ID_PRO_MONTHLY` / `_PRO_ANNUAL` / `_ULTIMATE_MONTHLY` / `_ULTIMATE_ANNUAL` | No | Server-side only. Razorpay Plan object ids, created once in the Dashboard. All 4 must be set for the (current) auto-renewing Subscriptions checkout to activate — see `.env.example`. |

Without any provider key, generation runs the deterministic demo engine — same
UI, visibly labeled "Demo mode".

See `supabase/migrations/` for the full schema (prompts, projects, teams,
BYOK keys, payments, plans, usage — all RLS-protected) — run each file once,
in order, in Supabase Studio → SQL Editor against a project, then add
`<your-origin>/auth/callback` under Auth → URL Configuration → Redirect URLs.

## Plans & billing

Three real, billed plans (`src/lib/plans.ts` is the single source of truth for
prices/limits/copy):

| Plan | Price | Limit | Sources per prompt |
| --- | --- | --- | --- |
| Free | ₹0 | 2 generations/day, for a 17-day trial from signup | 3 |
| Pro | ₹199/mo (₹1,799/yr) | 60 generations / 30 days | 10 |
| Ultimate | ₹499/mo (₹4,499/yr) | 150 generations / 30 days | Unlimited |

- Paid plans are **auto-renewing Razorpay Subscriptions** (monthly or
  annual) — subscribing activates the plan immediately and it renews itself
  each cycle until cancelled; cancelling is cancel-at-period-end (access
  rides out the period already paid for, no proration). Switching plans
  replaces the subscription immediately rather than stacking. (A user who
  paid under the older one-time-charge flow before this rollout keeps that
  fixed window unchanged until it naturally expires — see Known limitations.)
- A new signup lands on `/app/welcome` before their real destination — pick
  Free (start the trial) or pay for Pro/Ultimate immediately. Self-skips for
  any account older than 5 minutes.
- Quota is enforced server-side (`src/lib/usage.ts`, `generation_log` +
  `user_plans` tables) and only rations the **shared** key — a user's own
  BYOK key costs this deployment nothing, so it's never rationed. Hitting the
  limit produces **no fallback output at all** (not even a demo-mode prompt):
  the UI shows a "Plan limit reached" card with an Upgrade link, or, if a
  prior result exists, keeps it visible with an explanatory banner instead.
- Settings → Plan & billing shows all 3 plans side by side with the current
  one highlighted and a real checkout button to switch.
- A trial-days-left banner is shown app-wide to Free-trial users.
- Free is also limited to 6 of 15 prompt categories (`FREE_CATEGORY_IDS`,
  enforced server-side alongside the source limit above) and 6 of 12
  templates (template `tier: "pro"`, UI-only — templates are just canned
  starter text, no AI call happens from picking one).
- Free only shows a prompt's last 3 saved versions in Version history;
  older ones are listed but locked behind an upgrade prompt (UI-only —
  it's the user's own already-RLS-scoped data, not a cost/security
  boundary).

## Provider architecture

Two independent concepts, often confused in prompt tools:

- **Generation provider** — the model API SignalPrompt itself calls to *write*
  a prompt (`src/lib/ai/provider.ts` → `src/lib/ai/generate.ts`). Server-only;
  no key ever reaches the browser. The *shared* provider (OpenRouter, then
  Ollama Cloud, then Anthropic — first one configured) is what every
  signed-in user without their own BYOK key generates against, rationed per
  their plan. A signed-in user can instead save their own key for any of 9
  providers in Settings ("bring your own key") — AES-256-GCM encrypted at
  rest (`src/lib/crypto/secret-box.ts`), decrypted only inside the Server
  Action that calls the provider, and never rationed.
- **Target model** — the tool the *generated prompt is written for* (Claude,
  Claude Code, ChatGPT, Llama, Ollama, other), a plain config value in
  `src/lib/prompt-engine`. Selecting "Claude Code" as the target never
  executes Claude Code or anything else — the generation provider is
  explicitly instructed that it is only writing text, not performing the task.

`src/lib/generation.ts` is the single call site the UI uses: it tries the
resolved provider (shared or BYOK) via a Server Action, logs which key paid
for the call and its real cost when the provider reports one (shown to the
user — "Generated using your own API key" vs "...the shared key — cost:
$0.00XX"), and falls back to the deterministic demo engine
(`lib/prompt-engine/generate.ts`) on any provider failure that *isn't* a
plan-limit block — missing credentials, auth rejection, rate limit, timeout,
network error, or an unparseable response — surfacing a toast that says
which, never silently.

## Project layout

- `src/lib/prompt-engine/` — provider-independent generation engine: context
  normalization, category profiles (including Chatbot/Voicebot/Writing
  assistant/Code assistant), target-model adaptation, assembly, validation.
  Pure functions, unit-tested.
- `src/lib/session-import.ts` — parses a pasted/uploaded AI chat session
  export (ChatGPT's `conversations.json`, a generic `[{role, content}]`
  array, or a plain pasted conversation) into clean transcript text, used by
  the "Import session" source tab. Pure, unit-tested.
- `src/lib/ai/` — the generation provider boundary (`provider.ts`) and the
  real-generation service built on it (`generate.ts`), reached only through
  `generate-action.ts` (a Server Action), which also enforces the plan quota.
- `src/lib/generation.ts` — provider-or-demo orchestrator the UI calls.
- `src/lib/plans.ts` / `usage.ts` — plan definitions and quota
  checking/consumption (server-only).
- `src/lib/razorpay.ts` — server-only order creation + HMAC-SHA256 payment
  signature verification, reached only through `/api/razorpay/*`.
- `src/lib/supabase/` — browser/server Supabase clients, the session-refresh
  proxy, and the `prompts`/`preferences` repositories (auth-checked server-side,
  never trusting a client-supplied user id).
- `src/lib/prompt-library.ts` / `settings-library.ts` / `projects-library.ts`
  / `prompt-versions-library.ts` / `project-memory-library.ts` — single call sites for
  save/list/delete/rename/duplicate/move/version-history; branch to Supabase
  when signed in, else `src/lib/storage/` (localStorage), unchanged either
  way from the UI's view. Prompts optionally belong to a project
  (`GeneratedPrompt.projectId`); deleting a project ungroups its prompts in
  both backends, never deletes them. Every save that changes a prompt's
  markdown is snapshotted (DB trigger in the cloud, by hand in
  `storage/prompt-versions.ts` locally) — My prompts' "Version history" lists
  them read-only, with "Restore" creating a new version rather than
  overwriting history. A project can also hold remembered facts
  (`project_memory` table / `storage/project-memory.ts`); selecting a project
  in the workspace auto-injects those facts as a synthetic, visible source so
  every generation in that project includes them without retyping, and a
  newly generated prompt is auto-tagged with the selected project on save.
- `src/store/workspace-store.ts` — Zustand store wiring the workspace UI to
  the engine. Also owns the local, per-signed-in-user-scoped draft autosave
  (localStorage, never synced to an account) and its restore-on-load flow.
- `src/app/` — routes: `/` marketing, `/pricing`, `/app` workspace,
  `/app/welcome` post-signup plan choice, `/app/history` saved prompts,
  `/app/settings` (includes Plan & billing and BYOK), `/app/team`,
  `/app/templates`, `/app/usage`, `/app/payment-test` (temporary Razorpay
  smoke-test page), `/login`, `/signup`, `/invite/[token]`.
- `/templates/[slug]` and `/for/[provider]` — statically generated,
  crawlable detail pages (one per template, one per supported AI provider)
  for organic search discovery, each with its own metadata and schema.org
  markup. `robots.ts` / `sitemap.ts` / `llms.txt` route — crawl rules, a
  generated sitemap covering both, and a plain-text summary for AI answer
  engines (ChatGPT, Perplexity, etc.) to cite accurately.
- `src/app/api/razorpay/` — `create-subscription`/`verify-subscription-payment`/
  `cancel-subscription` (the current, auto-renewing flow; price lives in a
  Razorpay Plan object, never trusted from the client) plus the legacy
  `create-order`/`verify-payment` pair (kept running only for any
  pre-rollout one-time-charge payment still in flight) and a shared
  `webhook` handling both `payment.*` and `subscription.*` events.
- `src/app/api/plan/status/` — the signed-in user's current plan, usage, and
  trial-days-left, read by the header badge and the trial banner.
- `supabase/migrations/` — schema + RLS, applied manually (see above).

## Known limitations

- No transcription or vision provider wired up — audio/image sources require
  a manual text description; the UI says so and never claims otherwise.
- A user who paid under the older one-time-charge flow before the
  Subscriptions rollout keeps that fixed window, unchanged, until it
  naturally expires — it's not force-migrated and can't renew through the
  old flow anymore, since checkout now always creates a Subscription.
- International cards are blocked by Razorpay account eligibility (business
  type), not a code limitation; linking a PayPal account for international
  collection is possible but not implemented.
- The BYOK save → generate-with-your-key → remove flow is unit/e2e tested in
  isolation but hasn't been exercised end-to-end against a real signed-in
  account for every one of the 9 providers.
