import { test, expect, type Page } from "@playwright/test";

/**
 * Covers every target provider and every category individually — not the
 * full cross product, which would mostly re-prove the same wiring. Each case
 * asserts a distinctive, hand-written string unique to that target/category
 * (from src/lib/prompt-engine/adapt.ts and category-profiles.ts), so a
 * regression that silently drops the adaptation can't pass unnoticed.
 *
 * The real Provider → Model picker is backed by a live fetch to OpenRouter
 * (GET /api/models — see src/lib/ai/model-catalog.ts). playwright.config.ts's
 * webServer already forces that endpoint to a fixed fallback catalog for the
 * whole suite (E2E_DISABLE_LIVE_MODEL_FETCH), but this file also mocks it
 * explicitly with exactly one model per provider — this suite cares about
 * selecting providers cleanly, not which specific model ends up picked.
 */

const MOCK_PROVIDERS = [
  { id: "openai", label: "OpenAI", models: [{ id: "openai/gpt-6-astra", label: "GPT-6 Astra" }] },
  { id: "anthropic", label: "Anthropic", models: [{ id: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5" }] },
  { id: "google", label: "Google", models: [{ id: "google/gemini-4-argon", label: "Gemini 4 Argon" }] },
  { id: "meta", label: "Meta", models: [{ id: "meta/muse-wonder", label: "Muse Wonder" }] },
  { id: "mistralai", label: "Mistral", models: [{ id: "mistralai/mistral-large-4-0", label: "Mistral Large 4" }] },
  { id: "deepseek", label: "DeepSeek", models: [{ id: "deepseek/deepseek-v4-pro-0813", label: "DeepSeek V4 Pro" }] },
  { id: "x-ai", label: "xAI", models: [{ id: "x-ai/grok-4.7", label: "Grok 4.7" }] },
  { id: "qwen", label: "Alibaba (Qwen)", models: [{ id: "qwen/qwen3.8-max-prime", label: "Qwen3.8 Max Prime" }] },
  { id: "amazon", label: "Amazon", models: [{ id: "amazon/nova-2-lite-v1", label: "Nova 2 Lite" }] },
  { id: "microsoft", label: "Microsoft", models: [{ id: "microsoft/phi-4", label: "Phi 4" }] },
];

async function mockModelsEndpoint(page: Page) {
  await page.route("**/api/models", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ providers: MOCK_PROVIDERS }) })
  );
}

const TARGET_CASES: Array<{ provider: string; distinctiveText: RegExp }> = [
  { provider: "Anthropic", distinctiveText: /Flag any assumption you had to make/ },
  { provider: "OpenAI", distinctiveText: /Respond using the exact output format requested below/ },
  { provider: "Google", distinctiveText: /Ground the response in the provided context/ },
  { provider: "Meta", distinctiveText: /Use the plainest output format that satisfies the request/ },
  { provider: "Mistral", distinctiveText: /Keep the response focused; avoid unnecessary preamble/ },
  { provider: "DeepSeek", distinctiveText: /Show the key reasoning steps that led to non-obvious decisions/ },
  { provider: "xAI", distinctiveText: /Keep the tone direct; flag anything the request leaves ambiguous/ },
  { provider: "Alibaba (Qwen)", distinctiveText: /Keep the response explicitly structured and self-contained/ },
  { provider: "Amazon", distinctiveText: /Keep the response concise and cost-efficient/ },
  { provider: "Microsoft", distinctiveText: /within a reasonable length for a small model's context window/ },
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

test.describe("generation matrix — every target provider produces its own closing note", () => {
  for (const { provider, distinctiveText } of TARGET_CASES) {
    test(`target: ${provider}`, async ({ page }) => {
      await mockModelsEndpoint(page);
      await page.goto("/app");
      await page.getByLabel("What are you trying to get out of this?").fill("Plan a feature rollout");
      // Selecting the provider auto-selects its (only, in this mock) model.
      await page.getByLabel("Target provider").click();
      await page.getByRole("option", { name: provider, exact: true }).click();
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
