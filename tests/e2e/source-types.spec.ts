import { test, expect } from "@playwright/test";

/** Playwright's setInputFiles works directly on the hidden `sr-only` file
 * input inside FileDropZone even though it's visually hidden — it's not a
 * visibility-gated action. In-memory buffers avoid touching disk. */
function fakeFile(name: string, mimeType: string, sizeBytes = 1024) {
  return { name, mimeType, buffer: Buffer.alloc(sizeBytes, "x") };
}

test.describe("source types — each one individually changes generation output", () => {
  test("transcript source becomes background context", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Summarize this meeting");
    await page.getByRole("tab", { name: "Transcript" }).click();
    await page
      .getByPlaceholder("Paste a meeting transcript or minutes of meeting…")
      .fill("Alex: We agreed to ship the dashboard redesign by Friday, unique-transcript-marker-42.");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-transcript-marker-42/);
  });

  test("keywords source becomes distinct key facts, split on commas", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Brainstorm angles");
    await page.getByRole("tab", { name: "Keywords" }).click();
    await page.getByPlaceholder("comma, separated, keywords, or, short, phrases").fill("zebra-kw, falcon-kw, nimbus-kw");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toHaveValue(/zebra-kw/);
    await expect(output).toHaveValue(/falcon-kw/);
    await expect(output).toHaveValue(/nimbus-kw/);
  });

  test("existing-prompt source is framed as a prompt to improve, not fresh notes", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Improve this prompt");
    await page.getByRole("tab", { name: "Existing prompt" }).click();
    await page
      .getByPlaceholder("Paste a prompt you've already written, to refine or adapt it…")
      .fill("unique-existing-prompt-marker-77: write a blog post about cats");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-existing-prompt-marker-77/);
  });

  test("audio source (file + manual description) is referenced in the output", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Transcribe the standup");
    await page.getByRole("tab", { name: "Audio" }).click();
    await page.locator('input[type="file"]').setInputFiles(fakeFile("standup-recording.mp3", "audio/mpeg"));
    await expect(page.getByText("standup-recording.mp3")).toBeVisible();
    await page
      .getByPlaceholder(/No transcription provider is configured/)
      .fill("unique-audio-description-marker-13: team agreed on API contract");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-audio-description-marker-13/);
  });

  test("image source shows a thumbnail preview and is referenced in the output", async ({ page }) => {
    // A minimal valid 1x1 PNG, so <img> actually renders instead of erroring.
    const onePixelPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Build this screen");
    await page.getByRole("tab", { name: "Screenshot" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ name: "dashboard.png", mimeType: "image/png", buffer: onePixelPng });
    await expect(page.getByAltText("Preview of dashboard.png")).toBeVisible();
    await page
      .getByPlaceholder(/No vision provider is configured/)
      .fill("unique-image-description-marker-91: sidebar nav with 5 icons");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-image-description-marker-91/);
  });

  test("document source (file + manual description) is referenced in the output", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Summarize this doc");
    await page.getByRole("tab", { name: "Document" }).click();
    await page.locator('input[type="file"]').setInputFiles(fakeFile("spec.pdf", "application/pdf"));
    await page
      .getByPlaceholder("Paste the relevant text, or summarize what this document contains…")
      .fill("unique-document-marker-55: must support offline mode");
    await page.getByRole("button", { name: "Add source" }).click();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    await expect(page.getByLabel("Generated prompt, editable")).toHaveValue(/unique-document-marker-55/);
  });

  test("combining multiple source types includes all of them, listed under Source references", async ({ page }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Build the onboarding flow");

    await page.getByPlaceholder("Paste rough notes or an incomplete idea…").fill("unique-notes-marker-1");
    await page.getByRole("button", { name: "Add source" }).click();

    await page.getByRole("tab", { name: "Keywords" }).click();
    await page.getByPlaceholder("comma, separated, keywords, or, short, phrases").fill("unique-kw-marker-2");
    await page.getByRole("button", { name: "Add source" }).click();

    await page.getByRole("tab", { name: "Transcript" }).click();
    await page.getByPlaceholder("Paste a meeting transcript or minutes of meeting…").fill("unique-transcript-marker-3");
    await page.getByRole("button", { name: "Add source" }).click();

    await expect(page.getByText("Added sources (3)")).toBeVisible();
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toHaveValue(/unique-notes-marker-1/);
    await expect(output).toHaveValue(/unique-kw-marker-2/);
    await expect(output).toHaveValue(/unique-transcript-marker-3/);
    await expect(output).toHaveValue(/Source references/);
  });
});

test.describe("source types — file validation rejects bad input instead of silently accepting it", () => {
  test("rejects a file with the wrong extension", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("tab", { name: "Screenshot" }).click();
    await page.locator('input[type="file"]').setInputFiles(fakeFile("notes.txt", "text/plain"));
    await expect(page.getByText(/Unsupported file type/)).toBeVisible();
  });

  test("rejects a file over the stated size limit", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("tab", { name: "Screenshot" }).click(); // 10MB limit
    await page
      .locator('input[type="file"]')
      .setInputFiles(fakeFile("huge.png", "image/png", 11 * 1024 * 1024));
    await expect(page.getByText(/File is too large/)).toBeVisible();
  });

  test("rejects adding a file source with no description (no transcription/vision provider configured)", async ({
    page,
  }) => {
    await page.goto("/app");
    await page.getByRole("tab", { name: "Screenshot" }).click();
    await page.locator('input[type="file"]').setInputFiles(fakeFile("dashboard.png", "image/png"));
    await page.getByRole("button", { name: "Add source" }).click();
    await expect(page.getByText(/Add a short description/)).toBeVisible();
    await expect(page.getByText("Added sources (0)")).toBeVisible();
  });

  test("rejects adding a text source with empty content", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("button", { name: "Add source" }).click();
    await expect(page.getByText("Add some content before attaching this source.")).toBeVisible();
    await expect(page.getByText("Added sources (0)")).toBeVisible();
  });
});
