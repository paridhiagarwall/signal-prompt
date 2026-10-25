import { test, expect } from "@playwright/test";

test.describe("version history (guest/local mode)", () => {
  test("lists prior versions and restores one, creating a new version rather than losing history", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Version history smoke test ${Date.now()}`;

    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const originalContent = await output.inputValue();

    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    // Edit and save again so there are two genuinely different versions. The
    // first save's toast may still be dismissing, so assert on the button's
    // own state (not the toast, which can stack and become ambiguous) for
    // this second save.
    await output.fill(`${originalContent}\n\nEdited after first save.`);
    await expect(page.getByRole("button", { name: "Save prompt" })).toBeVisible();
    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.getByRole("link", { name: "My projects" }).click();
    await expect(page).toHaveURL(/\/app\/history$/);
    await page.getByRole("button", { name: /^All prompts/ }).click();

    const row = page.locator("li", { hasText: objective });
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Version history" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Version 2")).toBeVisible();
    await expect(dialog.getByText("Version 1")).toBeVisible();
    await expect(dialog.getByText("Current")).toBeVisible();

    // Expand version 1 and confirm it has the original (pre-edit) content.
    await dialog.getByText("Version 1").click();
    await expect(dialog.getByText("Edited after first save.")).not.toBeVisible();

    await dialog.getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText("Restored content from version 1.")).toBeVisible();

    await row.getByRole("button").first().click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(originalContent);
  });

  test("restoring a middle (non-adjacent) version works, and all versions remain listed afterward", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Middle version test ${Date.now()}`;

    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();
    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();

    const versionContents: string[] = [await output.inputValue()];
    await page.getByRole("button", { name: "Save prompt" }).click(); // v1
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    for (let i = 2; i <= 4; i++) {
      const content = `${versionContents[0]}\n\nMarker for version ${i}`;
      await output.fill(content);
      versionContents.push(content);
      await page.getByRole("button", { name: "Save prompt" }).click();
      await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
    }

    await page.getByRole("link", { name: "My projects" }).click();
    await page.getByRole("button", { name: /^All prompts/ }).click();
    const row = page.locator("li", { hasText: objective });
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Version history" }).click();

    const dialog = page.getByRole("dialog");
    for (const v of [1, 2, 3, 4]) {
      await expect(dialog.getByText(`Version ${v}`)).toBeVisible();
    }

    // Restore version 2 — neither the oldest nor the current (4th) version.
    await dialog.getByText("Version 2").click();
    await expect(dialog.getByText("Marker for version 3")).not.toBeVisible();
    await dialog.locator("li", { hasText: "Version 2" }).getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText("Restored content from version 2.")).toBeVisible();

    await row.getByRole("button").first().click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(output).toHaveValue(versionContents[1]); // version 2's content
  });
});
