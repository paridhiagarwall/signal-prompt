import { test, expect } from "@playwright/test";

test.describe("resilience — network failure during generation", () => {
  test("an aborted network request during generation does not leave the UI stuck spinning forever", async ({
    page,
  }) => {
    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill("Network failure during generation");

    // Server Actions POST to the current page URL with a "next-action" header —
    // aborting that specific request simulates a real network failure mid-call,
    // without touching ordinary navigation/asset requests.
    await page.route("**/app", async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"]) {
        await route.abort("failed");
        return;
      }
      await route.continue();
    });

    await page.getByRole("button", { name: "Generate prompt" }).click();

    // The Generate button must not stay stuck disabled/spinning forever — the
    // app must recover to an operable state within a reasonable time...
    await expect(page.getByRole("button", { name: "Generate prompt" })).toBeEnabled({ timeout: 10_000 });
    // ...and tell the user what happened, rather than failing silently.
    await expect(page.getByText(/Couldn't reach the server/)).toBeVisible();
  });
});
