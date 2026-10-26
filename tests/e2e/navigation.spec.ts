import { test, expect } from "@playwright/test";

test.describe("navigation", () => {
  test("homepage renders the real hero and primary CTA navigates to the workspace", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Your ideas, understood by AI." })).toBeVisible();

    // The workspace requires a signed-in account — the hero's primary CTA sends
    // a signed-out visitor to sign up first (with next= back to /app), not
    // straight into the workspace.
    await page.getByRole("link", { name: "Turn your idea into a prompt" }).first().click();
    await expect(page).toHaveURL(/\/signup\?next=/);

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

  test("sidebar Templates link stays inside the workspace, not the public marketing page", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    await page.goto("/app");
    await page.getByRole("link", { name: "Templates" }).click();
    await expect(page).toHaveURL(/\/app\/templates$/);
    await expect(page.getByRole("heading", { level: 1, name: "Templates" })).toBeVisible();
    // The workspace sidebar/topbar must still be present — a visitor who was
    // signed in a moment ago should never land back on marketing chrome.
    await expect(page.getByRole("link", { name: "New prompt" })).toBeVisible();

    await page.getByRole("link", { name: "Use template" }).first().click();
    await expect(page).toHaveURL(/\/app\?template=/);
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
    ];
    for (const { href, expectHeading } of checks) {
      const response = await page.goto(href);
      expect(response?.ok(), `${href} should respond 2xx`).toBeTruthy();
      await expect(page.getByRole("heading", { level: 1, name: expectHeading })).toBeVisible();
    }
    // /app and /settings require a signed-in account now — covered in the
    // "requires sign-in" describe block below, not here.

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

test.describe("desktop sidebar collapse", () => {
  test("toggling collapses nav labels to an icon rail, expands them back, and the choice survives a reload", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "collapse/expand is desktop-only; mobile uses the nav drawer instead");
    await page.goto("/app");

    const templatesLink = page.getByRole("link", { name: "Templates", exact: true });
    await expect(templatesLink).toBeVisible();

    const toggle = page.getByRole("button", { name: "Collapse sidebar" });
    await toggle.click();

    // Collapsed: the label text is gone, but the link is still reachable by
    // its accessible name (aria-label takes over).
    await expect(page.getByRole("link", { name: "Templates", exact: true })).toBeVisible();
    await expect(page.getByText("Templates", { exact: true })).not.toBeVisible();

    const expandToggle = page.getByRole("button", { name: "Expand sidebar" });
    await expect(expandToggle).toBeVisible();

    await page.reload();
    // The collapsed preference persisted across the reload.
    await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
    await expect(page.getByText("Templates", { exact: true })).not.toBeVisible();

    await page.getByRole("button", { name: "Expand sidebar" }).click();
    await expect(page.getByText("Templates", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  });
});

test.describe("app shell requires sign-in", () => {
  // Every other test in this file (and the rest of tests/e2e) runs with the
  // default x-e2e-bypass-auth: "1" header (see playwright.config.ts), which
  // restores guest access to /app and /settings for product-feature testing.
  // These tests specifically turn that off to verify the real gate. This
  // project always runs with Supabase deliberately unconfigured (see
  // playwright.config.ts), so the proxy's "accounts required" branch is what's
  // reachable here — the "configured, no session -> /login?next=" and
  // 1-hour-expiry branches are unit-tested directly in
  // src/lib/supabase/proxy.test.ts instead, since reaching them for real would
  // need a genuine Supabase session (deliberately not faked in browser e2e —
  // see auth-forms.spec.ts's history: mocking a Supabase session incorrectly
  // once caused tests to hit real production Supabase).
  test.use({ extraHTTPHeaders: { "x-e2e-bypass-auth": "0" } });

  for (const path of ["/app", "/app/history", "/app/usage", "/app/templates", "/app/team", "/app/settings"]) {
    test(`direct access to ${path} without accounts configured redirects to /accounts-required`, async ({
      page,
    }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(/\/accounts-required$/);
      await expect(page.getByRole("heading", { name: "Accounts required" })).toBeVisible();
    });
  }
});
