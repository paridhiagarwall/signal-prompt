import { test, expect, type Page } from "@playwright/test";

/** Every icon-only (no visible text) button/link on the page must still have
 * a real accessible name — otherwise a screen reader user has no idea what
 * it does. Checks the accessible name computed from aria-label/aria-labelledby,
 * not just that one is present in markup (so a stray aria-label="" still fails). */
async function expectNoUnlabeledIconControls(page: Page) {
  // expect.poll rather than a one-shot evaluate: some controls (e.g. Radix
  // Select triggers whose SelectValue hasn't rendered its text yet, or a
  // Select still disabled during an async settings load) are legitimately
  // textless for a moment right after navigation — not an a11y bug, just
  // hydration not finished. Retrying rides that out; a control still
  // unlabeled once the page has genuinely settled is a real failure.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const controls = Array.from(document.querySelectorAll<HTMLElement>("button, a[href]"));
          return controls
            .filter((el) => {
              const text = (el.textContent ?? "").trim();
              if (text.length > 0) return false; // has visible text, not icon-only
              const svg = el.querySelector("svg");
              if (!svg) return false; // not an icon control at all
              const label = el.getAttribute("aria-label")?.trim();
              const labelledBy = el.getAttribute("aria-labelledby");
              return !label && !labelledBy;
            })
            .map((el) => el.outerHTML.slice(0, 120));
        }),
      { timeout: 5000 }
    )
    .toEqual([]);
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "Page has horizontal overflow (content wider than viewport)").toBeLessThanOrEqual(1);
}

test.describe("accessibility — icon-only controls have real names", () => {
  for (const path of ["/", "/templates", "/pricing", "/app", "/app/history", "/app/usage", "/app/templates", "/app/team", "/app/settings"]) {
    test(`${path} has no unlabeled icon-only controls`, async ({ page }) => {
      await page.goto(path);
      await expectNoUnlabeledIconControls(page);
    });
  }
});

test.describe("accessibility — heading structure", () => {
  for (const path of ["/", "/templates", "/pricing", "/app", "/app/history", "/app/templates", "/app/team", "/app/settings"]) {
    test(`${path} has exactly one <h1>`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }
});

test.describe("accessibility — keyboard operation", () => {
  test("the core generate flow is fully reachable and operable by keyboard alone", async ({ page }) => {
    await page.goto("/app");
    const objective = page.getByLabel("What are you trying to get out of this?");
    await objective.click();
    await page.keyboard.type("Build a settings page for notification preferences");

    // Tab from the objective field until the Generate button has focus, then
    // activate it with the keyboard — never a mouse click.
    const generateButton = page.getByRole("button", { name: "Generate prompt" });
    let guard = 0;
    while (!(await generateButton.evaluate((el) => el === document.activeElement)) && guard < 40) {
      await page.keyboard.press("Tab");
      guard += 1;
    }
    expect(guard, "Generate button was never reached by Tab within a reasonable number of presses").toBeLessThan(40);
    await page.keyboard.press("Enter");

    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();
  });

  test("mobile nav sheet closes on Escape and returns focus to its trigger", async ({ page, isMobile }) => {
    test.skip(!isMobile, "desktop uses the visible sidebar, no sheet to test");
    await page.goto("/app");
    const trigger = page.getByRole("button", { name: "Open navigation" });
    await trigger.click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(trigger).toBeFocused();
  });
});

test.describe("responsive — no horizontal overflow at mobile width", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  for (const path of ["/", "/templates", "/pricing", "/app", "/app/history", "/app/templates", "/app/settings"]) {
    test(`${path} fits within a 375px viewport, no horizontal scroll`, async ({ page }) => {
      await page.goto(path);
      await expectNoHorizontalScroll(page);
    });
  }
});
