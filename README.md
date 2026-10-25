# SignalPrompt

From scattered context to AI-ready instructions. A multimodal prompt-generation
workspace: bring voice notes, meeting transcripts, screenshots, documents, or
rough ideas, pick a target AI model, and get a structured, editable prompt back.

## Stack

Next.js 16 (App Router, Turbopack, Cache Components), TypeScript (strict),
Tailwind CSS v4, shadcn/ui (Radix, Nova preset), Lucide icons, Zustand,
Supabase (Auth + Postgres + RLS), Anthropic Claude API (generation provider),
Vitest.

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
| `npm test` | Vitest unit tests (prompt engine, templates, AI generation) |
| `npx next typegen` | Regenerate typed route props after adding/removing routes |

## Environment variables

Nothing is required to run the app — every feature degrades to a local,
unauthenticated, demo-mode equivalent without env vars. Copy `.env.example` to
`.env.local` and fill in what you want to enable.

| Variable | Required | Effect |
| --- | --- | --- |
| `OLLAMA_API_KEY` | No | Server-side only. Enables real AI-generated prompts via Ollama Cloud (`https://ollama.com/api/chat`, model `gpt-oss:120b`). Checked before `ANTHROPIC_API_KEY` if both are set. |
| `ANTHROPIC_API_KEY` | No | Server-side only. Alternate generation provider (Claude). Used only if `OLLAMA_API_KEY` is absent. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Enables accounts and cloud-synced prompts/preferences. Without them, "Sign in" explains accounts aren't configured and the app stays fully usable as a guest, saving to `localStorage`. Both are safe for the browser — access is enforced by Postgres Row Level Security, not by keeping the key secret. |
| `BYOK_ENCRYPTION_KEY` | No | Server-side only. 32-byte key, base64-encoded (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). Enables the "Your own AI provider key" section in Settings — without it, that section explains BYOK isn't available yet rather than silently storing keys unencrypted. Requires Supabase to also be configured (the key is stored per-user, RLS-scoped). |

Without either provider key, generation runs the deterministic demo engine —
same UI, visibly labeled "Demo mode".

See `supabase/migrations/` for the schema (`prompts`, `prompt_versions`,
`user_preferences` including BYOK columns, `projects`, all RLS-protected) —
run each file once, in order, in Supabase Studio → SQL Editor against a
project, then add `<your-origin>/auth/callback` under Auth → URL
Configuration → Redirect URLs.

## Provider architecture

Two independent concepts, often confused in prompt tools:

- **Generation provider** — the model API SignalPrompt itself calls to *write*
  a prompt (`src/lib/ai/provider.ts` → `src/lib/ai/generate.ts`, Anthropic
  Claude today). Server-only; the key never reaches the browser.
- **Target model** — the tool the *generated prompt is written for* (Claude,
  Claude Code, ChatGPT, Llama, Ollama, other), a plain config value in
  `src/lib/prompt-engine`. Selecting "Claude Code" as the target never
  executes Claude Code or anything else — the generation provider is
  explicitly instructed that it is only writing text, not performing the task.

`src/lib/generation.ts` is the single call site the UI uses: it tries the
configured provider via a Server Action, and falls back to the deterministic
demo engine (`lib/prompt-engine/generate.ts`) on any failure — missing
credentials, auth rejection, rate limit, timeout, network error, or an
unparseable response — surfacing a toast that says which, never silently.

A signed-in user can optionally set their own generation-provider API key in
Settings ("bring your own key"). It's AES-256-GCM encrypted at rest
(`src/lib/crypto/secret-box.ts`) with a server-only key, decrypted only inside
the Server Action that calls the provider, and overrides the shared
`OLLAMA_API_KEY`/`ANTHROPIC_API_KEY` for that user's generations only.

## Project layout

- `src/lib/prompt-engine/` — provider-independent generation engine: context
  normalization, category profiles, target-model adaptation, assembly,
  validation. Pure functions, unit-tested.
- `src/lib/session-import.ts` — parses a pasted/uploaded AI chat session
  export (ChatGPT's `conversations.json`, a generic `[{role, content}]`
  array, or a plain pasted conversation) into clean transcript text, used by
  the "Import session" source tab. Pure, unit-tested.
- `src/lib/ai/` — the generation provider boundary (`provider.ts`) and the
  real-generation service built on it (`generate.ts`), reached only through
  `generate-action.ts` (a Server Action).
- `src/lib/generation.ts` — provider-or-demo orchestrator the UI calls.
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
  the engine.
- `src/app/` — routes: `/` marketing, `/app` workspace, `/app/history` saved
  prompts, `/app/usage`, `/templates`, `/settings`, `/pricing`, `/login`,
  `/signup`, `/pricing`.
- `supabase/migrations/` — schema + RLS, applied manually (see above).

## Known limitations

- No transcription or vision provider wired up — audio/image sources require
  a manual text description; the UI says so and never claims otherwise.
- No billing — pricing page is informational only, nothing is charged.
- The Anthropic provider path is implemented and unit tested against mocked
  responses but has not been exercised against a real Anthropic key. The
  Ollama Cloud path *has* been verified live — see
  `src/lib/ai/generate.live.test.ts` (skipped unless a provider key is present
  in the environment running the test; run with
  `OLLAMA_API_KEY=... npx vitest run src/lib/ai/generate.live.test.ts`).
- BYOK encryption/decryption is unit tested (`src/lib/crypto/secret-box.test.ts`)
  and the UI's signed-out gating is covered by Playwright
  (`tests/e2e/settings.spec.ts`), but the full save → generate-with-your-key →
  remove flow hasn't been exercised against a real signed-in account yet — no
  authenticated test user exists in the e2e suite to drive it.
