import { test, expect } from "@playwright/test";

test.describe("navigation", () => {
  test("homepage renders the real hero and primary CTA navigates to the workspace", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Your ideas, understood by AI." })).toBeVisible();

    await page.getByRole("link", { name: "Turn your idea into a prompt" }).first().click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole("heading", { name: "New prompt" })).toBeVisible();

    expect(errors, `Unexpected page errors: ${errors.join("; ")}`).toEqual([]);
  });

  test("top nav reaches templates and pricing with real content, not placeholders", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop header nav is hidden behind the mobile menu — covered by the mobile-menu test");
    await page.goto("/");

    await page.getByRole("link", { name: "Templates", exact: true }).first().click();
    await expect(page).toHaveURL(/\/templates$/);
    await expect(page.getByRole("heading", { level: 1, name: "Templates" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Build a SaaS website" })).toBeVisible();

    await page.goto("/pricing");
    await expect(page.getByRole("heading", { level: 1, name: "Pricing" })).toBeVisible();
    await expect(page.getByText("Free").first()).toBeVisible();
    await expect(page.getByText("Pro").first()).toBeVisible();
  });

  test("mobile menu opens, navigates, and closes", async ({ page, isMobile }) => {
    test.skip(!isMobile, "desktop uses the visible header nav instead");
    await page.goto("/");

    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog");
    await expect(menu).toBeVisible();

    await menu.getByRole("link", { name: "Pricing", exact: true }).click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(menu).not.toBeVisible();
  });

  test("unknown route renders a real 404, not a crash", async ({ page }) => {
    const response = await page.goto("/this-route-does-not-exist");
    expect(response?.status()).toBe(404);
  });

  test("template search actually filters the visible cards", async ({ page }) => {
    await page.goto("/templates");
    const search = page.getByPlaceholder("Search templates…");
    await expect(page.getByText("Debug an application")).toBeVisible();

    await search.fill("research");
    await expect(page.getByText("Research a market")).toBeVisible();
    await expect(page.getByText("Debug an application")).not.toBeVisible();
  });

  test("sign-in page is reachable and shows a real form (or an honest not-configured state)", async ({ page }) => {
    await page.goto("/login");
    const hasForm = await page.getByLabel("Email").isVisible().catch(() => false);
    const hasFallback = await page.getByText("Accounts aren't configured").isVisible().catch(() => false);
    expect(hasForm || hasFallback, "Expected either a real sign-in form or the honest not-configured message").toBe(true);
  });
});
