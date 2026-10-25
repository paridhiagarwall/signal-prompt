import { test, expect } from "@playwright/test";

test.describe("projects (guest/local mode)", () => {
  test("create a project, move a prompt into it (grouped under its own section), then delete it (ungrouping, not deleting, the prompt)", async ({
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

    // Move the saved prompt into it — My prompts groups by project, so the
    // row now lives under a "<project name> (1)" section instead of a flat list.
    await row.getByRole("button", { name: `Actions for ${objective}` }).click();
    await page.getByRole("menuitem", { name: "Move to project" }).click();
    await page.getByRole("dialog").getByRole("combobox").click();
    await page.getByRole("option", { name: projectName }).click();
    await page.getByRole("button", { name: "Move" }).click();
    await expect(page.getByText(`Moved to "${projectName}".`)).toBeVisible();

    const projectGroup = page.locator("section", { has: page.getByRole("button", { name: `${projectName} (1)` }) });
    await expect(projectGroup).toBeVisible();
    await expect(projectGroup.locator("li", { hasText: objective })).toBeVisible();
    // With every prompt grouped, the "Ungrouped" section — having nothing
    // left in it — doesn't render at all.
    await expect(page.getByRole("button", { name: /^Ungrouped/ })).not.toBeVisible();

    // Collapsing the group hides its prompts without losing them.
    await page.getByRole("button", { name: `${projectName} (1)` }).click();
    await expect(page.locator("li", { hasText: objective })).not.toBeVisible();
    await page.getByRole("button", { name: `${projectName} (1)` }).click();
    await expect(page.locator("li", { hasText: objective })).toBeVisible();

    // Deleting the project ungroups the prompt instead of deleting it. With
    // no projects left, the list falls back to a flat (header-less) view.
    await page.getByRole("button", { name: "Manage projects" }).click();
    await page.getByRole("button", { name: `Delete ${projectName}` }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.getByText("Project deleted. Its prompts are now ungrouped.")).toBeVisible();

    await expect(page.locator("li", { hasText: objective })).toBeVisible();
    // The project itself is gone, so no group section for it can remain —
    // scoped to a button role to avoid matching the (still-present) toast text.
    await expect(page.getByRole("button", { name: new RegExp(`^${projectName} \\(`) })).not.toBeVisible();
  });

  test("renaming a project via inline edit (Enter and blur both commit) updates it everywhere it's shown", async ({
    page,
  }) => {
    await page.goto("/app/history");
    await page.getByRole("button", { name: "Manage projects" }).click();
    const manageDialog = page.getByRole("dialog");
    const originalName = `Before rename ${Date.now()}`;
    await manageDialog.getByPlaceholder("New project name…").fill(originalName);
    await manageDialog.getByRole("button", { name: "Create project" }).click();
    await expect(manageDialog.getByText(originalName, { exact: true })).toBeVisible();

    // Commit via Enter.
    const renamedViaEnter = `Renamed via Enter ${Date.now()}`;
    await manageDialog.getByRole("button", { name: `Rename ${originalName}` }).click();
    const renameInput = manageDialog.locator("input").last();
    await renameInput.fill(renamedViaEnter);
    await renameInput.press("Enter");
    await expect(page.getByText("Project renamed.")).toBeVisible(); // toast renders outside the dialog
    await expect(manageDialog.getByText(renamedViaEnter, { exact: true })).toBeVisible();

    // Commit via blur (click elsewhere in the dialog).
    const renamedViaBlur = `Renamed via blur ${Date.now()}`;
    await manageDialog.getByRole("button", { name: `Rename ${renamedViaEnter}` }).click();
    await manageDialog.locator("input").last().fill(renamedViaBlur);
    await manageDialog.getByPlaceholder("New project name…").click(); // moves focus elsewhere -> blur
    await expect(manageDialog.getByText(renamedViaBlur, { exact: true })).toBeVisible();
  });

  test("many projects (6+) all appear in the manage dialog", async ({ page }) => {
    await page.goto("/app/history");
    await page.getByRole("button", { name: "Manage projects" }).click();
    const manageDialog = page.getByRole("dialog");

    const names = Array.from({ length: 6 }, (_, i) => `Bulk project ${i + 1} ${Date.now()}`);
    for (const name of names) {
      await manageDialog.getByPlaceholder("New project name…").fill(name);
      await manageDialog.getByRole("button", { name: "Create project" }).click();
      await expect(manageDialog.getByText(name, { exact: true })).toBeVisible();
    }
  });
});
