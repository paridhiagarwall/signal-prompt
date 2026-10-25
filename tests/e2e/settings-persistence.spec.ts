import { test, expect } from "@playwright/test";

test.describe("settings — defaults persist across a reload (guest/local mode)", () => {
  test("default target model, category, and detail all survive a page reload", async ({ page }) => {
    await page.goto("/app/settings");

    // Asserting on each Select's own displayed value rather than the "Settings
    // saved." toast — three saves in quick succession can leave more than one
    // toast stacked at once, making a toast-text locator ambiguous.
    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "Meta", exact: true }).click();
    await expect(page.getByLabel("Target provider")).toHaveText("Meta");

    await page.getByLabel("Default category").click();
    await page.getByRole("option", { name: "Debugging & testing" }).click();
    await expect(page.getByLabel("Default category")).toHaveText("Debugging & testing");

    await page.getByLabel("Default output detail").click();
    await page.getByRole("option", { name: "Comprehensive", exact: true }).click();
    await expect(page.getByLabel("Default output detail")).toHaveText("Comprehensive");

    await page.reload();
    await expect(page.getByLabel("Target provider")).toHaveText("Meta");
    await expect(page.getByLabel("Default category")).toHaveText("Debugging & testing");
    await expect(page.getByLabel("Default output detail")).toHaveText("Comprehensive");
  });

  test("a saved default target model is actually used as the starting value in the workspace", async ({ page }) => {
    await page.goto("/app/settings");
    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "Google", exact: true }).click();
    await expect(page.getByText("Settings saved.")).toBeVisible();

    await page.goto("/app");
    await expect(page.getByLabel("Target provider")).toHaveText("Google");
  });

  test("theme selection applies the real dark/light class to <html>, and persists", async ({ page }) => {
    await page.goto("/app/settings");

    await page.getByLabel("Theme").click();
    await page.getByRole("option", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.getByLabel("Theme").click();
    await page.getByRole("option", { name: "Light", exact: true }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await expect(page.locator("html")).toHaveClass(/light/);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/light/);
  });

  test("clearing the local prompt library actually empties it", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `To be cleared ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();
    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.goto("/app/history");
    await page.getByRole("button", { name: /^Ungrouped/ }).click();
    await expect(page.locator("li", { hasText: objective })).toBeVisible();

    await page.goto("/app/settings");
    await page.getByRole("button", { name: "Clear local prompt library" }).click();
    await expect(page.getByText("Local prompt library cleared.")).toBeVisible();

    await page.goto("/app/history");
    await expect(page.getByText("No saved prompts yet")).toBeVisible();
  });
});
