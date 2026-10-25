import { test, expect } from "@playwright/test";

test.describe("draft autosave (unsaved New-prompt work)", () => {
  test("unsaved objective text survives a reload and shows a restore toast", async ({ page }) => {
    const objective = `Unsaved draft smoke test ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);

    // Debounced write — give it a moment to actually land in storage.
    await expect(async () => {
      const raw = await page.evaluate(() => localStorage.getItem("signalprompt:v1:draft"));
      expect(raw).toContain(objective);
    }).toPass({ timeout: 3000 });

    await page.reload();
    await expect(page.getByLabel("What are you trying to get out of this?")).toHaveValue(objective);
    await expect(page.getByText("Restored your unsaved draft.")).toBeVisible();
  });

  test("clicking New prompt discards the draft", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Discard me ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);

    await expect(async () => {
      const raw = await page.evaluate(() => localStorage.getItem("signalprompt:v1:draft"));
      expect(raw).toContain(objective);
    }).toPass({ timeout: 3000 });

    await page.getByRole("link", { name: "New prompt", exact: true }).click();
    await expect(page.getByLabel("What are you trying to get out of this?")).toHaveValue("");

    const raw = await page.evaluate(() => localStorage.getItem("signalprompt:v1:draft"));
    expect(raw).toBeNull();

    await page.reload();
    await expect(page.getByLabel("What are you trying to get out of this?")).toHaveValue("");
    await expect(page.getByText("Restored your unsaved draft.")).not.toBeVisible();
  });

  test("explicitly saving the prompt clears the draft — a reload starts fresh, not re-restored", async ({ page }) => {
    const objective = `Saved, not a draft ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();

    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    const raw = await page.evaluate(() => localStorage.getItem("signalprompt:v1:draft"));
    expect(raw).toBeNull();

    await page.reload();
    await expect(page.getByLabel("What are you trying to get out of this?")).toHaveValue("");
    await expect(page.getByText("Restored your unsaved draft.")).not.toBeVisible();
  });
});
