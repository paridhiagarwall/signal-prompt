import { test, expect } from "@playwright/test";

test.describe("project memory (guest/local mode)", () => {
  test("a remembered fact is automatically included in generation and the saved prompt lands in the project", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");

    // Create a project first (project memory needs one to attach to).
    await page.goto("/app/history");
    await page.getByRole("button", { name: "Manage projects" }).click();
    const projectName = `Acme Corp ${Date.now()}`;
    await page.getByRole("dialog").getByPlaceholder("New project name…").fill(projectName);
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("dialog").getByText(projectName, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");

    // Select it in the workspace and remember a fact.
    await page.goto("/app");
    await page.getByLabel("Project", { exact: true }).click();
    await page.getByRole("option", { name: projectName }).click();

    const factText = "Our target audience is enterprise IT administrators";
    await page.getByPlaceholder("e.g. Our stack is Next.js and Supabase").fill(factText);
    await page.getByRole("button", { name: "Remember" }).click();
    // The fact appears both in the project-memory list (a <span>) and, correctly,
    // in "Added sources" as a transparency preview of the auto-injected source
    // (a <p>) — scope to the list item specifically.
    await expect(page.locator("span").filter({ hasText: factText })).toBeVisible();
    await expect(page.getByText("Project memory (1)")).toBeVisible();

    // Generate without mentioning the fact anywhere else — it should still show up.
    await page.getByLabel("What are you trying to get out of this?").fill("Write a product announcement");
    await page.getByRole("button", { name: "Generate prompt" }).click();

    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    await expect(output).toHaveValue(/enterprise IT administrators/);

    // Saving auto-assigns the prompt to the selected project.
    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.getByRole("link", { name: "My prompts", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/history$/);
    // My prompts groups by project — the prompt lands under a
    // "<project name> (1)" section instead of carrying a per-row badge.
    const projectGroup = page.locator("section", { has: page.getByRole("button", { name: `${projectName} (1)` }) });
    await expect(projectGroup.locator("li", { hasText: "Write a product announcement" })).toBeVisible();
  });

  test("switching projects swaps which facts are included, and clearing the project removes them", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");

    await page.goto("/app/history");
    const manageDialog = page.getByRole("dialog");

    await page.getByRole("button", { name: "Manage projects" }).click();
    const projectA = `Project A ${Date.now()}`;
    await manageDialog.getByPlaceholder("New project name…").fill(projectA);
    await manageDialog.getByRole("button", { name: "Create project" }).click();
    await expect(manageDialog.getByText(projectA, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/app");
    await page.getByLabel("Project", { exact: true }).click();
    await page.getByRole("option", { name: projectA }).click();
    await page.getByPlaceholder("e.g. Our stack is Next.js and Supabase").fill("Fact unique to project A");
    await page.getByRole("button", { name: "Remember" }).click();
    await expect(page.locator("span").filter({ hasText: "Fact unique to project A" })).toBeVisible();

    // Clear the project — its memory section (and the fact, everywhere) should disappear.
    await page.getByLabel("Project", { exact: true }).click();
    await page.getByRole("option", { name: "No project" }).click();
    await expect(page.getByText("Fact unique to project A")).not.toBeVisible();
    await expect(page.getByText(/Project memory \(/)).not.toBeVisible();
  });

  test("many facts (5+) all persist across a page reload and all reach generation", async ({ page, isMobile }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");

    await page.goto("/app/history");
    await page.getByRole("button", { name: "Manage projects" }).click();
    const projectName = `Memory depth test ${Date.now()}`;
    await page.getByRole("dialog").getByPlaceholder("New project name…").fill(projectName);
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("dialog").getByText(projectName, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/app");
    await page.getByLabel("Project", { exact: true }).click();
    await page.getByRole("option", { name: projectName }).click();

    const facts = Array.from({ length: 5 }, (_, i) => `Fact-${i + 1}-${Date.now()}`);
    for (const fact of facts) {
      await page.getByPlaceholder("e.g. Our stack is Next.js and Supabase").fill(fact);
      await page.getByRole("button", { name: "Remember" }).click();
      await expect(page.locator("span").filter({ hasText: fact })).toBeVisible();
    }
    await expect(page.getByText("Project memory (5)")).toBeVisible();

    // Reload the page entirely — facts live in localStorage, not component state.
    await page.reload();
    await page.getByLabel("Project", { exact: true }).click();
    await page.getByRole("option", { name: projectName }).click();
    await expect(page.getByText("Project memory (5)")).toBeVisible();
    for (const fact of facts) {
      await expect(page.locator("span").filter({ hasText: fact })).toBeVisible();
    }

    await page.getByLabel("What are you trying to get out of this?").fill("Generate with all 5 facts");
    await page.getByRole("button", { name: "Generate prompt" }).click();
    const output = page.getByLabel("Generated prompt, editable");
    await expect(output).toBeVisible();
    for (const fact of facts) {
      await expect(output).toHaveValue(new RegExp(fact));
    }
  });
});
