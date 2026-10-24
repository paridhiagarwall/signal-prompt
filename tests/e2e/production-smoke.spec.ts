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

  test("the core prompt-generation journey works end to end, whatever mode is active", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "New prompt" })).toBeVisible();

    await page
      .getByLabel("What are you trying to get out of this?")
      .fill("Production smoke test: write release notes for a minor bugfix release");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    // Real provider calls are network-bound; demo mode is instant either way.
    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible({ timeout: 45_000 });
    const value = await output.inputValue();
    expect(value.length).toBeGreaterThan(20);
    expect(value).toContain("release notes");

    // Mode-agnostic: whichever badge is showing, it must be one of the two honest states —
    // never neither (which would mean the label itself broke).
    const demoBadge = page.getByText("Demo mode — generated locally");
    const aiBadge = page.getByText("AI-generated");
    await expect(demoBadge.or(aiBadge)).toBeVisible();

    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByText("Prompt copied.")).toBeVisible();
  });
});
