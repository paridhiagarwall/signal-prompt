import { test, expect } from "@playwright/test";

test.describe("projects (guest/local mode)", () => {
  test("create a project, move a prompt into it, filter by it, then delete it (ungrouping, not deleting, the prompt)", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "sidebar nav is desktop-only; covered by the desktop project");
    const objective = `Projects smoke test ${Date.now()}`;

    await page.goto("/app");
    await page.getByLabel("What are you trying to get out of this?").fill(objective);
    await page.getByRole("button", { name: "Generate prompt" }).click();
    await expect(page.getByLabel("Generated prompt, editable")).toBeVisible();
    await page.getByRole("button", { name: "Save prompt" }).click();
    await expect(page.getByText("Saved to My prompts.")).toBeVisible();

    await page.getByRole("link", { name: "My prompts" }).click();
    await expect(page).toHaveURL(/\/app\/history$/);

    const row = page.locator("li", { hasText: objective });
    await expect(row).toBeVisible();

    // Create a project via the manage-projects dialog.
    await page.getByRole("button", { name: "Manage projects" }).click();
    const projectName = `Marketing ${Date.now()}`;
    const manageDialog = page.getByRole("dialog");
    await manageDialog.getByPlaceholder("New project name…").fill(projectName);
    await manageDialog.getByRole("button", { name: "Create project" }).click();
    await expect(manageDialog.getByText(projectName, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");

    // Move the saved prompt into it.
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Move to project" }).click();
    await page.getByRole("dialog").getByRole("combobox").click();
    await page.getByRole("option", { name: projectName }).click();
    await page.getByRole("button", { name: "Move" }).click();
    await expect(page.getByText(`Moved to "${projectName}".`)).toBeVisible();
    await expect(row.getByText(projectName)).toBeVisible();

    // Filtering by the project shows it; filtering to "Ungrouped" hides it.
    const projectFilter = page.getByRole("combobox").nth(1);
    await projectFilter.click();
    await page.getByRole("option", { name: projectName }).click();
    await expect(page.locator("li", { hasText: objective })).toBeVisible();

    await projectFilter.click();
    await page.getByRole("option", { name: "Ungrouped" }).click();
    await expect(page.locator("li", { hasText: objective })).not.toBeVisible();

    await projectFilter.click();
    await page.getByRole("option", { name: "All projects" }).click();
    await expect(page.locator("li", { hasText: objective })).toBeVisible();

    // Deleting the project ungroups the prompt instead of deleting it.
    await page.getByRole("button", { name: "Manage projects" }).click();
    await page.getByRole("button", { name: `Delete ${projectName}` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Project deleted. Its prompts are now ungrouped.")).toBeVisible();

    await expect(page.locator("li", { hasText: objective })).toBeVisible();
    await expect(page.locator("li", { hasText: objective }).getByText(projectName)).not.toBeVisible();
  });
});
