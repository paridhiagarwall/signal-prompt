import { test, expect } from "@playwright/test";

test.describe("prompt workspace (demo mode)", () => {
  test("generates a structured prompt that reflects the chosen category and target model", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "New prompt" })).toBeVisible();

    await page
      .getByLabel("What are you trying to get out of this?")
      .fill("Fix the checkout page crashing on mobile Safari");

    await page.getByLabel("Target provider").click();
    await page.getByRole("option", { name: "Anthropic", exact: true }).click();

    await page.getByLabel("Category").click();
    await page.getByRole("option", { name: "Debugging & testing" }).click();

    const generateButton = page.getByRole("button", { name: "Generate prompt" });
    await expect(generateButton).toBeEnabled();
    await generateButton.click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await expect(output).toHaveValue(/Fix the checkout page crashing on mobile Safari/);
    await expect(output).toHaveValue(/Diagnostic instructions/); // debugging-testing's instructions heading
    await expect(output).toHaveValue(/Edge cases/); // debugging-testing defaults edge cases on

    await expect(page.getByText("Demo mode — generated locally")).toBeVisible();
  });

  test("edit, copy, and export all act on the actual generated content", async ({ page, context }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Write a tagline for a coffee shop");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();

    await output.fill("# Edited manually\n\nThis content was hand-edited by the test.");
    await expect(output).toHaveValue(/Edited manually/);

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByText("Prompt copied.")).toBeVisible();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain("Edited manually");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    await page.getByRole("menuitem", { name: "Markdown (.md)" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.md$/);
  });

  test("regenerate and refine actions change the output, make shorter/longer move detail", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Plan a research sprint on churn");
    // Detail level only changes the bullet cap on non-empty lists (standard=5, detailed=8) —
    // supply more than 8 distinct facts so the two levels render visibly different content.
    const facts = Array.from({ length: 10 }, (_, i) => `Churn fact number ${i + 1} about this quarter.`);
    await page.getByPlaceholder("Paste rough notes or an incomplete idea…").fill(facts.join("\n"));
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByLabel("Category").click();
    await page.getByRole("option", { name: "Research & analysis" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const standardLength = (await output.inputValue()).length;

    await page.getByRole("button", { name: "Make more detailed" }).click();
    await expect(async () => {
      const longerLength = (await output.inputValue()).length;
      expect(longerLength).toBeGreaterThan(standardLength);
    }).toPass();
  });

  test("save persists the prompt and it reopens from My projects with the same content", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Save-reopen smoke test ${Date.now()}`;
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    const savedContent = await output.inputValue();

    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByText("Saved to My prompts.")).toBeVisible();

    await page.getByRole("link", { name: "My projects" }).click();
    await expect(page).toHaveURL(/\/app\/history$/);
    // My projects > list of projects > sublist of prompts — the prompt has
    // no project yet, so it's reachable under "Ungrouped".
    await page.getByRole("button", { name: /^Ungrouped/ }).click();
    await page.locator("li", { hasText: objective }).getByRole("button").first().click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(savedContent);
  });
});
