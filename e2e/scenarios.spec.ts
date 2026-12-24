import { test, expect } from '@playwright/test';

test.describe('Scenarios page', () => {
  test.beforeEach(async ({ page }) => {
    // Seed demo data by visiting home first
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.goto('/scenarios');
    await page.waitForSelector('#scenario-name', { timeout: 15000 });
  });

  test('renders scenario name input and project checklist', async ({ page }) => {
    await expect(page.locator('#scenario-name')).toBeVisible();
    // There should be at least one project checkbox
    const checkboxes = page.getByRole('checkbox');
    await expect(checkboxes.first()).toBeVisible();
  });

  test('metrics section is present', async ({ page }) => {
    await expect(
      page.getByText(/ECV|Portfolio|Total Resources|NPVI/i).first()
    ).toBeVisible({ timeout: 8000 });
  });

  test('toggling a project off updates the checklist state', async ({ page }) => {
    // Find the first checked checkbox and record its id so we can re-locate it
    const firstChecked = page.getByRole('checkbox', { checked: true }).first();
    await expect(firstChecked).toBeVisible();
    const projectId = await firstChecked.getAttribute('id');
    await firstChecked.click();
    // Re-locate by id — Radix Checkbox uses data-state attribute
    const sameCheckbox = page.locator(`#${projectId}`);
    await expect(sameCheckbox).toHaveAttribute('data-state', 'unchecked', { timeout: 5000 });
  });

  test('Optimize button panel opens on click', async ({ page }) => {
    await page.getByRole('button', { name: /optimize/i }).click();
    await expect(page.locator('#resource-constraint')).toBeVisible();
  });

  test('Optimize with a resource constraint runs and closes panel', async ({ page }) => {
    await page.getByRole('button', { name: /optimize/i }).click();
    await page.locator('#resource-constraint').fill('5000000');
    // The optimizer card below has its own Run button once its chunk loads.
    await page.locator('#optimize-panel').getByRole('button', { name: /^run$/i }).click();
    await expect(page.locator('#resource-constraint')).not.toBeVisible({ timeout: 5000 });
  });

  test('saving a scenario shows it in the Load scenario dropdown', async ({ page }) => {
    await page.locator('#scenario-name').fill('Test Scenario E2E');
    await page.getByRole('button', { name: /^save$/i }).click();
    await expect(page.getByRole('combobox', { name: /load saved scenario/i })).toBeVisible({ timeout: 5000 });
  });

  test('an edit and a delete of a scenario survive a reload', async ({ page }) => {
    const load = page.getByRole('combobox', { name: 'Load saved scenario' });
    const open = async (name: string) => {
      await load.click();
      await page.getByRole('option', { name }).click();
      await expect(page.locator('#scenario-name')).toHaveValue(name);
    };
    await page.locator('#scenario-name').fill('Budget cut');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Scenario "Budget cut" saved.')).toBeVisible();

    await page.locator('#scenario-name').fill('Deeper cut');
    await page.getByRole('button', { name: 'None' }).click();
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.getByText('Scenario "Deeper cut" updated.')).toBeVisible();
    await page.reload();
    await open('Deeper cut');
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete Scenario' }).click();
    await expect(page.getByText('Scenario "Deeper cut" deleted.')).toBeVisible();
    await page.reload();
    await expect(page.locator('#scenario-name')).toBeVisible();
    await expect(load).toHaveCount(0);
  });
});
