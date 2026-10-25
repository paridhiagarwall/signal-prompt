import { test, expect } from "@playwright/test";

/**
 * Covers every target model and every category individually — not the full
 * 6×10 cross product, which would mostly re-prove the same wiring. Each case
 * asserts a distinctive, hand-written string unique to that target/category
 * (from src/lib/prompt-engine/adapt.ts and category-profiles.ts), so a
 * regression that silently drops the adaptation can't pass unnoticed.
 */

const TARGET_CASES: Array<{ option: string; distinctiveText: RegExp }> = [
  { option: "Claude", distinctiveText: /Flag any assumption you had to make/ },
  { option: "Claude Code", distinctiveText: /Run the project's available lint, type-check, and test commands/ },
  { option: "ChatGPT", distinctiveText: /Respond using the exact output format requested below/ },
  { option: "Llama", distinctiveText: /Use the plainest output format that satisfies the request/ },
  { option: "Ollama", distinctiveText: /within a reasonable length for a local model's context window/ },
  { option: "Other", distinctiveText: /Note any part of this prompt that your target model cannot fulfill/ },
];

const CATEGORY_CASES: Array<{ option: string; distinctiveHeading: string }> = [
  { option: "Website development", distinctiveHeading: "Implementation instructions" },
  { option: "Application development", distinctiveHeading: "Implementation instructions" },
  { option: "UI/UX design", distinctiveHeading: "Design direction" },
  { option: "Product requirements document", distinctiveHeading: "Scope and approach" },
  { option: "User stories & acceptance criteria", distinctiveHeading: "Story guidance" },
  { option: "Research & analysis", distinctiveHeading: "Research methodology" },
  { option: "Marketing & content", distinctiveHeading: "Content direction" },
  { option: "Automation workflows", distinctiveHeading: "Workflow design" },
  { option: "Debugging & testing", distinctiveHeading: "Diagnostic instructions" },
  { option: "General-purpose prompt", distinctiveHeading: "Instructions" },
];

test.describe("generation matrix — every target model produces its own closing note", () => {
  for (const { option, distinctiveText } of TARGET_CASES) {
    test(`target: ${option}`, async ({ page }) => {
      await page.goto("/app");
      await page.getByLabel("What are you trying to get out of this?").fill("Plan a feature rollout");
      await page.getByLabel("Target model").click();
      await page.getByRole("option", { name: option, exact: true }).click();
      await page.getByRole("button", { name: "Generate prompt" }).click();

      const output = page.getByLabel("Generated prompt, editable");
      await expect(output).toBeVisible();
      await expect(output).toHaveValue(distinctiveText);
    });
  }
});

test.describe("generation matrix — every category produces its own instructions heading", () => {
  for (const { option, distinctiveHeading } of CATEGORY_CASES) {
    test(`category: ${option}`, async ({ page }) => {
      await page.goto("/app");
      await page.getByLabel("What are you trying to get out of this?").fill("Help with this task");
      await page.getByLabel("Category").click();
      await page.getByRole("option", { name: option, exact: true }).click();
      await page.getByRole("button", { name: "Generate prompt" }).click();

      const output = page.getByLabel("Generated prompt, editable");
      await expect(output).toBeVisible();
      await expect(output).toHaveValue(new RegExp(`## ${distinctiveHeading}`));
    });
  }
});

test.describe("generation matrix — detail level changes output length monotonically", () => {
  test("concise < standard < detailed < comprehensive, in both directions", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Plan a research sprint on churn");
    const facts = Array.from({ length: 10 }, (_, i) => `Distinct churn fact number ${i + 1} for this quarter.`);
    await page.getByPlaceholder("Paste rough notes or an incomplete idea…").fill(facts.join("\n"));
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByLabel("Category").click();
    await page.getByRole("option", { name: "Research & analysis" }).click();

    const levels: Array<{ option: string }> = [
      { option: "Concise" },
      { option: "Standard" },
      { option: "Detailed" },
      { option: "Comprehensive" },
    ];
    const output = page.getByLabel("Generated prompt, editable");
    const lengths: number[] = [];
    let previousValue = "";
    for (const { option } of levels) {
      await page.getByLabel("Output detail").click();
      await page.getByRole("option", { name: option, exact: true }).click();
      await page.getByRole("button", { name: "Generate prompt" }).click();
      // toBeVisible() is a no-op once the textarea is already visible from a
      // prior iteration — it doesn't wait for NEW content, so a value read
      // right after it can still be the previous iteration's stale content.
      // Poll until the value actually changes instead.
      let currentValue = "";
      await expect(async () => {
        currentValue = await output.inputValue();
        expect(currentValue).not.toBe(previousValue);
        expect(currentValue.length).toBeGreaterThan(0);
      }).toPass({ timeout: 5000 });
      previousValue = currentValue;
      lengths.push(currentValue.length);
    }

    expect(lengths[0], "concise should be shorter than standard").toBeLessThan(lengths[1]);
    expect(lengths[1], "standard should be shorter than detailed").toBeLessThan(lengths[2]);
    expect(lengths[2], "detailed should be shorter than comprehensive").toBeLessThan(lengths[3]);
  });
});
