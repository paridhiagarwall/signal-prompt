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

  test("signed-out header offers sign up, not direct workspace access", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop header CTAs are covered here; mobile menu uses the same gating logic");
    await page.goto("/");

    await expect(page.getByRole("link", { name: "Start creating" })).toHaveCount(0);
    await page.getByRole("link", { name: "Start a free trial", exact: true }).first().click();
    await expect(page).toHaveURL(/\/signup$/);
  });

  test("signed-out visitor using a template is sent to sign up first, not straight into the workspace", async ({
    page,
  }) => {
    await page.goto("/templates");

    await page.getByRole("link", { name: "Use template" }).first().click();
    await expect(page).toHaveURL(/\/signup\?next=/);
  });

  test("sign-in page is reachable and shows a real form (or an honest not-configured state)", async ({ page }) => {
    await page.goto("/login");
    const hasForm = await page.getByLabel("Email").isVisible().catch(() => false);
    const hasFallback = await page.getByText("Accounts aren't configured").isVisible().catch(() => false);
    expect(hasForm || hasFallback, "Expected either a real sign-in form or the honest not-configured message").toBe(true);
  });

  test("browser back/forward works correctly between marketing and the workspace", async ({ page }) => {
    await page.goto("/");
    await page.goto("/templates");
    await page.goto("/pricing");
    await page.goBack();
    await expect(page).toHaveURL(/\/templates$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/templates$/);
  });

  test("every footer link resolves to real content, not a 404 or dead anchor", async ({ page }) => {
    await page.goto("/");
    const checks: Array<{ href: string; expectHeading: RegExp | string }> = [
      { href: "/templates", expectHeading: "Templates" },
      { href: "/pricing", expectHeading: "Pricing" },
      { href: "/app", expectHeading: "New prompt" },
      { href: "/settings", expectHeading: "Settings" },
    ];
    for (const { href, expectHeading } of checks) {
      const response = await page.goto(href);
      expect(response?.ok(), `${href} should respond 2xx`).toBeTruthy();
      await expect(page.getByRole("heading", { level: 1, name: expectHeading })).toBeVisible();
    }

    await page.goto("/");
    // The footer repeats Features/Targets/FAQ but not "How it works" — not a
    // bug, it just doesn't duplicate every header nav item.
    for (const hash of ["#features", "#targets", "#faq"]) {
      // Scoped to the footer: the same href also exists in the desktop header
      // nav (hidden on mobile via `hidden md:flex`) and the mobile sheet nav —
      // an unscoped locator's .first() can resolve to a CSS-hidden match and
      // hang waiting for it to become actionable.
      // "#targets" is linked 4x in the footer (one per model) — any works.
      await page.locator("footer").locator(`a[href="/${hash}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`\\${hash}$`));
      const section = page.locator(hash);
      await expect(section).toBeVisible();
    }
  });

  test("the desktop header's \"How it works\" link resolves to that section", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop header nav is hidden behind the mobile menu");
    await page.goto("/");
    await page.locator('nav a[href="/#how-it-works"]').click();
    await expect(page).toHaveURL(/#how-it-works$/);
    await expect(page.locator("#how-it-works")).toBeVisible();
  });
});

test.describe("app shell navigation", () => {
  test("every sidebar item navigates and marks itself active; guest badge is honest", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar is desktop-only; mobile nav covered separately below");
    await page.goto("/app");

    await expect(page.getByText("Guest workspace")).toBeVisible();
    await expect(page.getByText("Saved locally · Demo mode")).toBeVisible();

    // My prompts / Usage / New prompt all stay inside the /app/* shell (the
    // sidebar persists and marks itself active). Settings and Templates are
    // standalone public pages (src/app/settings, src/app/templates — siblings
    // of src/app/app, not children of it) that drop the sidebar entirely, by
    // design, so they're checked separately below without an aria-current assertion.
    const inShellItems: Array<{ name: string; url: RegExp }> = [
      { name: "My prompts", url: /\/app\/history$/ },
      { name: "Usage", url: /\/app\/usage$/ },
      { name: "New prompt", url: /\/app$/ },
    ];
    for (const { name, url } of inShellItems) {
      await page.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    }

    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
  });

  test("mobile nav sheet opens, lists every item, and closes after navigating", async ({ page, isMobile }) => {
    test.skip(!isMobile, "desktop uses the visible sidebar instead");
    await page.goto("/app");

    await page.getByRole("button", { name: "Open navigation" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    for (const label of ["New prompt", "My prompts", "Templates", "Usage", "Settings"]) {
      await expect(sheet.getByRole("link", { name: label, exact: true })).toBeVisible();
    }

    await sheet.getByRole("link", { name: "Usage", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/usage$/);
    await expect(sheet).not.toBeVisible();
  });

  test("direct URL access to every app-shell route works for a guest, no auth redirect", async ({ page }) => {
    for (const path of ["/app", "/app/history", "/app/usage", "/settings"]) {
      const response = await page.goto(path);
      expect(response?.ok(), `${path} should respond 2xx for a guest`).toBeTruthy();
      await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
    }
  });
});
