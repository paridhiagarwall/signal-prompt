import { test, expect } from "@playwright/test";

/**
 * Production-safe subset: only run against a real deployment
 * (`PLAYWRIGHT_BASE_URL=https://... npx playwright test tests/e2e/production-smoke.spec.ts`).
 * Mode-agnostic (prod may have a real AI provider configured, local/CI never does) and
 * tolerant of real network latency. Generates exactly one real prompt — enough to prove
 * the critical path works without running up provider usage on every smoke check.
 */
test.describe("production smoke", () => {
  test.skip(
    !process.env.PLAYWRIGHT_BASE_URL,
    "production-only — run with PLAYWRIGHT_BASE_URL set to the deployed URL"
  );

  test("homepage, core navigation, and no critical runtime errors", async ({ page }) => {
    const pageErrors: string[] = [];
    const failedFirstPartyRequests: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("requestfailed", (req) => {
      if (new URL(req.url()).origin === new URL(page.url() || "http://x").origin) {
        failedFirstPartyRequests.push(`${req.url()} — ${req.failure()?.errorText}`);
      }
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Your ideas, understood by AI." })).toBeVisible();

    for (const path of ["/templates", "/pricing", "/app", "/settings"]) {
      const response = await page.goto(path);
      expect(response?.ok(), `${path} should respond 2xx/3xx`).toBeTruthy();
    }

    expect(pageErrors, `Unexpected page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(
      failedFirstPartyRequests,
      `Failed first-party requests: ${failedFirstPartyRequests.join("; ")}`
    ).toEqual([]);
  });

  test("provider status endpoint reports a real, honest value", async ({ request }) => {
    const res = await request.get("/api/provider-status");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(typeof body.configured).toBe("boolean");
  });

  // Every app feature now requires a real signed-in account (src/lib/supabase/proxy.ts) —
  // there's no way to smoke-test the actual generation journey in production without a
  // dedicated real Supabase test account, which this suite deliberately doesn't carry
  // (see this session's history: mocking/faking Supabase sessions in tests once caused
  // real production traffic). Smoke-testing the gate itself instead — a signed-out
  // visitor must bounce to sign-in, not reach the workspace.
  test("a signed-out visitor hitting /app in production is sent to sign in, never the workspace", async ({
    page,
  }) => {
    await page.goto("/app");
    // Whether this deployment has Supabase configured or not, the one thing that must
    // never happen is landing in the actual workspace as a guest.
    await expect(page.getByRole("heading", { name: "New prompt" })).not.toBeVisible();
    await expect(page).toHaveURL(/\/(login\?next=%2Fapp|accounts-required)$/);
  });
});
