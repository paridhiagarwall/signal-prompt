import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test.describe("output panel — export produces real, correct file content", () => {
  test("exported .md file content matches the editor exactly, not just its filename", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("unique-export-content-marker-1");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const editorContent = await output.inputValue();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Markdown (.md)" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.md$/);

    const filePath = await download.path();
    expect(filePath, "download should save to a real path").toBeTruthy();
    const fileContent = readFileSync(filePath!, "utf-8");
    expect(fileContent).toBe(editorContent);
  });

  test("exported .txt file content matches the editor exactly", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("unique-export-content-marker-2");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const editorContent = await output.inputValue();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Plain text (.txt)" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.txt$/);

    const filePath = await download.path();
    const fileContent = readFileSync(filePath!, "utf-8");
    expect(fileContent).toBe(editorContent);
  });

  test("exported file reflects manual edits made after generation, not the original output", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("original content");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await output.fill("unique-hand-edited-content-marker-3");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Markdown (.md)" }).click();
    const download = await downloadPromise;
    const fileContent = readFileSync((await download.path())!, "utf-8");
    expect(fileContent).toBe("unique-hand-edited-content-marker-3");
  });
});

test.describe("output panel — refine actions", () => {
  test("Make shorter is disabled at Concise, Make more detailed is disabled at Comprehensive", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("x");
    await page.getByLabel("Output detail").click();
    await page.getByRole("option", { name: "Concise", exact: true }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();

    await expect(page.getByRole("button", { name: "Make shorter" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Make more detailed" })).toBeEnabled();

    // Concise -> standard -> detailed -> comprehensive: 3 clicks to the far end.
    const moreDetailed = page.getByRole("button", { name: "Make more detailed" });
    for (let i = 0; i < 3; i++) {
      await moreDetailed.click();
      // Each click disables the button while generating, then re-enables (or,
      // on the final click, stays disabled at the Comprehensive boundary) —
      // wait for the in-flight generation to settle before the next click.
      await expect(page.getByRole("button", { name: "Regenerate" })).toBeEnabled({ timeout: 5000 });
    }
    await expect(moreDetailed).toBeDisabled();
    await expect(page.getByRole("button", { name: "Make shorter" })).toBeEnabled();
  });

  test("Improve prompt increases detail and turns on edge cases + acceptance criteria", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Improve this one");
    await page.getByLabel("Category").click();
    // marketing-content defaults edge cases/acceptance criteria OFF, so a change is observable.
    await page.getByRole("option", { name: "Marketing & content" }).click();
    await page.getByLabel("Output detail").click();
    await page.getByRole("option", { name: "Concise", exact: true }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await expect(output).not.toHaveValue(/## Edge cases/);

    await page.getByRole("button", { name: "Improve prompt" }).click();
    await expect(output).toHaveValue(/## Edge cases/);
    await expect(output).toHaveValue(/## Acceptance criteria/);
  });

  test("Regenerate with unchanged inputs produces identical content in demo mode (deterministic)", async ({
    page,
  }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Deterministic regenerate check");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const first = await output.inputValue();

    let second = "";
    await expect(async () => {
      await page.getByRole("button", { name: "Regenerate" }).click();
      second = await output.inputValue();
      expect(second.length).toBeGreaterThan(0);
    }).toPass({ timeout: 5000 });

    expect(second).toBe(first);
  });

  test("changing target model from the output panel's own selector regenerates with the new adaptation", async ({
    page,
  }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Switch target after generating");
    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "Anthropic", exact: true }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await expect(output).toHaveValue(/Flag any assumption you had to make/);

    await page.getByLabel("Change target provider").click();
    await page.getByRole("option", { name: "OpenAI", exact: true }).click();
    await expect(output).toHaveValue(/Respond using the exact output format requested below/);
  });
});
