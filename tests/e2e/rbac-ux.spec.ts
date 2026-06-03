import { expect, test } from "@playwright/test";

test("shows no-access badges and no-org tenant guidance by default", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Tenants" })).toBeVisible();
  await expect(page.getByText("Select an organization to add tenants.")).toBeVisible();

  const noAccessChips = page.getByText("no access", { exact: true });
  await expect(noAccessChips.first()).toBeVisible();
  await expect(noAccessChips).toHaveCount(7);
});

test("hides tenant no-org guidance after organization is selected", async ({ page }) => {
  await page.goto("/");

  const helperText = page.getByText("Select an organization to add tenants.");
  await expect(helperText).toBeVisible();

  const orgSelect = page.locator('label:has-text("Active organization") + select');
  await expect(orgSelect).toBeVisible();

  const selectedOrgValue = await orgSelect.evaluate((selectElement) => {
    const select = selectElement as HTMLSelectElement;
    const firstOrgOption = Array.from(select.options).find((option) => option.value);
    return firstOrgOption?.value ?? null;
  });

  test.skip(!selectedOrgValue, "No organizations available to select in this environment");
  await orgSelect.selectOption(selectedOrgValue as string);

  await expect(helperText).not.toBeVisible();
});