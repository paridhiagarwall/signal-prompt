import { test, expect } from "@playwright/test";

test.describe("settings — bring your own key", () => {
  test("guest (signed-out) settings page never shows the BYOK section", async ({ page }) => {
    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

    // BYOK requires an account to store the encrypted key against (RLS-scoped row) —
    // a guest has no account, so the section must not render at all, not just be disabled.
    await expect(page.getByText("Your own AI provider key")).not.toBeVisible();
    await expect(page.getByLabel("API key")).not.toBeVisible();
  });

  test("defaults and appearance sections still work alongside the new BYOK section", async ({ page }) => {
    await page.goto("/app/settings");
    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "OpenAI", exact: true }).click();
    await expect(page.getByText("Settings saved.")).toBeVisible();
  });
});
