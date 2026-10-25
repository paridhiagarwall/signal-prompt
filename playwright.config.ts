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
    ...(bypassSecret
      ? { extraHTTPHeaders: { "x-vercel-protection-bypass": bypassSecret } }
      : {}),
  },
  projects: [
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
