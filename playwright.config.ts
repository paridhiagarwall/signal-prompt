import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const AUTH_PORT = 3101;
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;
const AUTH_BASE_URL = `http://localhost:${AUTH_PORT}`;

// Vercel preview deployments are gated behind Vercel Authentication by default.
// "Protection Bypass for Automation" (Vercel project settings) issues a secret that,
// sent as this header on every request, lets CI reach a preview URL without logging in.
// Only relevant when testing against a real deployment (PLAYWRIGHT_BASE_URL set);
// local/CI-default runs use the webServer below and never see this header.
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

// Only meaningful against the local/CI webServer below, never a real deployment —
// restores guest access to /app and /settings for this suite's product-feature
// tests (see isE2ETestBypassActive() in src/lib/supabase/proxy.ts). Must never be
// sent toward a real deployment, so it's omitted entirely when PLAYWRIGHT_BASE_URL
// is set (production/preview smoke runs).
const e2eBypassHeader: Record<string, string> = process.env.PLAYWRIGHT_BASE_URL
  ? {}
  : { "x-e2e-bypass-auth": "1" };

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["html", { open: "never" }], ["github"]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Deterministic, fast runs: the app's motion system (MotionConfig
    // reducedMotion="user") jumps straight to each animation's end state
    // under this, so tests never race a fade/stagger transition.
    reducedMotion: "reduce",
    extraHTTPHeaders: {
      ...e2eBypassHeader,
      ...(bypassSecret ? { "x-vercel-protection-bypass": bypassSecret } : {}),
    },
  },
  projects: [
    // navigation.spec.ts's own gating tests override x-e2e-bypass-auth to "0"
    // per-test to verify the real redirect behavior instead of this default.
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // Only run against a local build — no auth test run against a real deployment.
    ...(!process.env.PLAYWRIGHT_BASE_URL
      ? [
          {
            name: "auth-chromium",
            testDir: "./tests/e2e-auth",
            use: { ...devices["Desktop Chrome"], baseURL: AUTH_BASE_URL },
          },
          {
            name: "auth-mobile-chromium",
            testDir: "./tests/e2e-auth",
            use: { ...devices["Pixel 7"], baseURL: AUTH_BASE_URL },
          },
        ]
      : []),
  ],
  // Skipped when PLAYWRIGHT_BASE_URL points at an already-running deployment
  // (preview/production smoke tests) — only start local servers for local/CI runs.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: `npm run build && npm run start -- -p ${PORT}`,
          url: BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          // Force demo mode regardless of .env.local — PR/local tests must be deterministic
          // and must never depend on a paid provider call.
          env: {
            OLLAMA_API_KEY: "",
            ANTHROPIC_API_KEY: "",
            // Without this, a local run picks up real Supabase credentials from
            // .env.local (Next.js inlines NEXT_PUBLIC_* at build time) while CI
            // never has them — silently different "configured" states between
            // environments. Force both to match CI exactly.
            NEXT_PUBLIC_SUPABASE_URL: "",
            NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
            // Lets this suite's existing guest-mode product coverage (generation,
            // settings, version history, projects, resilience, accessibility — see
            // src/lib/supabase/proxy.ts) reach /app and /settings without a real
            // Supabase session. Scoped to only this local/CI test server — see
            // isE2ETestBypassActive()'s doc comment for why it can't reach a real
            // deployment.
            E2E_TEST_BYPASS_AUTH: "1",
            // Deterministic for the same reason as the provider keys above —
            // without this, every test that loads /app would make this app's
            // server issue a real outbound call to OpenRouter. See
            // src/lib/ai/model-catalog.ts.
            E2E_DISABLE_LIVE_MODEL_FETCH: "1",
          },
        },
        {
          command: `npm run build && npm run start -- -p ${AUTH_PORT}`,
          url: AUTH_BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
          env: {
            OLLAMA_API_KEY: "",
            ANTHROPIC_API_KEY: "",
            // Deliberately fake — just needs to be truthy so AuthShell renders
            // the real form instead of its "not configured" fallback. The
            // sign-in/sign-up forms call our own /api/auth/* Route Handlers
            // (not the Supabase SDK directly) and tests/e2e-auth mocks those
            // Route Handlers via page.route(), so no Supabase client in the
            // browser ever needs to be real, and the real Route Handler code
            // never executes for a mocked request (page.route intercepts
            // before the request leaves the browser) — zero real Supabase
            // traffic, no secrets needed here at all.
            NEXT_PUBLIC_SUPABASE_URL: "https://fake-test-project.supabase.co",
            NEXT_PUBLIC_SUPABASE_ANON_KEY: "fake-anon-key-for-tests-only",
            // Separate build output — see next.config.ts — so this build can run
            // concurrently with the main demo-mode build above without both
            // `next build` processes racing on .next/.
            NEXT_DIST_DIR: ".next-auth",
          },
        },
      ],
});
