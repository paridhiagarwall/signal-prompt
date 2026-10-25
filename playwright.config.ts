import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${PORT}`;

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
    ...(bypassSecret
      ? { extraHTTPHeaders: { "x-vercel-protection-bypass": bypassSecret } }
      : {}),
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  // Skipped when PLAYWRIGHT_BASE_URL points at an already-running deployment
  // (preview/production smoke tests) — only start a local server for local/CI runs.
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${PORT}`,
        url: BASE_URL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        // Force demo mode regardless of .env.local — PR/local tests must be deterministic
        // and must never depend on a paid provider call.
        env: { OLLAMA_API_KEY: "", ANTHROPIC_API_KEY: "" },
      },
});
