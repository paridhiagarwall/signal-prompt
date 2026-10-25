import { test, expect } from "@playwright/test";

async function saveNewPrompt(page: import("@playwright/test").Page, objective: string, category?: string) {
  await page.goto("/app");
  await page.getByLabel("What are you trying to get out of this?").fill(objective);
  if (category) {
    await page.getByLabel("Category").click();
    await page.getByRole("option", { name: category }).click();
  }
  await page.getByRole("button", { name: "Generate prompt" }).click();
  await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();
  await page.getByRole("button", { name: "Save prompt" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
}

/** My projects > list of projects > sublist of prompts — none of these
 * tests move a prompt into a project, so it always lands in "Ungrouped". */
async function openUngrouped(page: import("@playwright/test").Page) {
  await page.goto("/app/history");
  await page.getByRole("button", { name: /^Ungrouped/ }).click();
}

test.describe("My projects — search and filtering", () => {
  test("search filters by title, case-insensitively, and clears cleanly", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const unique = Date.now();
    await saveNewPrompt(page, `Zephyr onboarding flow ${unique}`);
    await saveNewPrompt(page, `Nimbus billing page ${unique}`);

    await page.getByRole("link", { name: "My projects" }).click();
    await expect(page).toHaveURL(/\/app\/history$/);
    await page.getByRole("button", { name: /^Ungrouped/ }).click();

    const search = page.getByPlaceholder("Search saved prompts…");
    await search.fill(`zephyr`);
    await expect(page.locator("li", { hasText: `Zephyr onboarding flow ${unique}` })).toBeVisible();
    await expect(page.locator("li", { hasText: `Nimbus billing page ${unique}` })).not.toBeVisible();

    await search.fill("");
    await expect(page.locator("li", { hasText: `Zephyr onboarding flow ${unique}` })).toBeVisible();
    await expect(page.locator("li", { hasText: `Nimbus billing page ${unique}` })).toBeVisible();
  });

  test("category filter and search combine (both must match)", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const unique = Date.now();
    await saveNewPrompt(page, `Combo filter target ${unique}`, "Marketing & content");
    await saveNewPrompt(page, `Combo filter other ${unique}`, "Research & analysis");

    await openUngrouped(page);
    await page.getByPlaceholder("Search saved prompts…").fill(`Combo filter`);
    await page.getByRole("combobox").click(); // the only combobox left is the category filter
    await page.getByRole("option", { name: "Marketing & content" }).click();

    await expect(page.locator("li", { hasText: `Combo filter target ${unique}` })).toBeVisible();
    await expect(page.locator("li", { hasText: `Combo filter other ${unique}` })).not.toBeVisible();
  });

  test("empty states: no prompts yet vs. no prompts match the current filters", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    await page.goto("/app/history");
    // Fresh guest storage per test (new browser context) — genuinely empty,
    // so the top-level "My projects" list itself shows the empty state.
    await expect(page.getByText("No saved prompts yet")).toBeVisible();

    await saveNewPrompt(page, `Only this one ${Date.now()}`);
    await openUngrouped(page);
    await page.getByPlaceholder("Search saved prompts…").fill("definitely-does-not-exist-xyz");
    await expect(page.getByText("No prompts match your search")).toBeVisible();
  });
});

test.describe("My projects — rename, duplicate, delete", () => {
  test("renaming to an empty value is rejected, a real new title is saved", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Rename me ${Date.now()}`;
    await saveNewPrompt(page, objective);
    await openUngrouped(page);

    const row = page.locator("li", { hasText: objective });
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();

    const input = page.getByRole("dialog").locator("input");
    await input.fill("");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    // Empty rename is silently rejected (no-op) — dialog stays open rather
    // than saving a blank title.
    await expect(page.getByRole("dialog")).toBeVisible();

    const newTitle = `Renamed title ${Date.now()}`;
    await input.fill(newTitle);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Prompt renamed.")).toBeVisible();
    await expect(page.locator("li", { hasText: newTitle })).toBeVisible();
    await expect(page.locator("li", { hasText: objective })).not.toBeVisible();
  });

  test("duplicate preserves category/target/detail and appears as a distinct entry", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Duplicate me ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "Meta", exact: true }).click();
    await page.getByLabel("Category").click();
    await page.getByRole("option", { name: "Debugging & testing" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();
    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await openUngrouped(page);
    const row = page.locator("li", { hasText: objective });
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect(page.getByText("Prompt duplicated.")).toBeVisible();

    const copy = page.locator("li", { hasText: `${objective} (copy)` });
    await expect(copy).toBeVisible();
    await expect(copy.getByText("Meta")).toBeVisible();
    await expect(copy.getByText("Debugging & testing")).toBeVisible();
    // Original is untouched, both exist independently.
    await expect(page.locator("li", { hasText: objective }).first()).toBeVisible();
  });

  test("deleting is reversible via Cancel, destructive via Delete", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Delete me ${Date.now()}`;
    await saveNewPrompt(page, objective);
    await openUngrouped(page);

    const row = page.locator("li", { hasText: objective });
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("li", { hasText: objective })).toBeVisible();

    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Prompt deleted.")).toBeVisible();
    await expect(page.locator("li", { hasText: objective })).not.toBeVisible();
  });
});
