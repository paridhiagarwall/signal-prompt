import { test, expect } from "@playwright/test";

test.describe("session import (demo mode)", () => {
  test("parses a pasted chat export into a transcript source and includes it in generation", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { name: "New prompt" })).toBeVisible();

    await page.getByRole("tab", { name: "Import session" }).click();

    const exportJson = JSON.stringify([
      { role: "user", content: "How do I deduplicate a list in Python?" },
      { role: "assistant", content: "Use list(dict.fromkeys(items)) to preserve order while deduping." },
    ]);
    await page.getByPlaceholder("Paste JSON or plain conversation text here…").fill(exportJson);
    await page.getByRole("button", { name: "Add source" }).click();

    await expect(page.getByText("Imported 2 messages (chat export).")).toBeVisible();
    await expect(page.getByText("Imported session 1")).toBeVisible();

    await page.getByLabel("What are you trying to get out of this?").fill("Summarize this conversation");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await expect(output).toHaveValue(/deduplicate a list in Python/);
  });

  test("rejects unparseable JSON with a clear error instead of silently adding garbage", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("tab", { name: "Import session" }).click();

    await page.getByPlaceholder("Paste JSON or plain conversation text here…").fill('{"foo": "bar"}');
    await page.getByRole("button", { name: "Add source" }).click();

    await expect(page.getByText(/not a known chat export format/)).toBeVisible();
    await expect(page.getByText("Added sources (0)")).toBeVisible();
  });

  test("treats a plain pasted conversation (not JSON) as valid, readable content", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("tab", { name: "Import session" }).click();

    await page
      .getByPlaceholder("Paste JSON or plain conversation text here…")
      .fill("You: what's the weather API rate limit?\nAssistant: 60 requests per minute on the free tier.");
    await page.getByRole("button", { name: "Add source" }).click();

    await expect(page.getByText("Imported as plain text.")).toBeVisible();
    await expect(page.getByText("Added sources (1)")).toBeVisible();
  });

  test("uploading a .json file (not just pasting) reads and parses its content", async ({ page }) => {
    const exportJson = JSON.stringify([
      { role: "user", content: "unique-uploaded-file-marker-99" },
      { role: "assistant", content: "Got it, noted." },
    ]);

    await page.goto("/app");
    await page.getByRole("tab", { name: "Import session" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "chat-export.json", mimeType: "application/json", buffer: Buffer.from(exportJson) });

    // The file's content is read into the textarea automatically.
    await expect(page.getByPlaceholder("Paste JSON or plain conversation text here…")).toHaveValue(exportJson);

    await page.getByRole("button", { name: "Add source" }).click();
    await expect(page.getByText("Imported 2 messages (chat export).")).toBeVisible();
    await expect(page.getByText("chat-export.json", { exact: true })).toBeVisible(); // uploaded filename used as the source label

    await page.getByLabel("What are you trying to get out of this?").fill("Summarize this");
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-uploaded-file-marker-99/);
  });
});
