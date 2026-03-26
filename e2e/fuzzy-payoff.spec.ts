import { test, expect } from '@playwright/test';

// Uses demo project proj-robo-picker (Gate 3, active) which has financials seeded.
const PROJECT_ID = 'proj-robo-picker';
const FINANCIALS_URL = `/pipeline/${PROJECT_ID}/financials`;

/**
 * Navigate to home first so demo data seeds into localStorage, then go to financials.
 * Clearing localStorage before the home visit ensures a fresh seed each test.
 */
async function goToFinancials(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  // Visit home again so the store seeds demo data
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.goto(FINANCIALS_URL);
  // Wait for the tab list to appear — Radix Tabs renders a role="tablist"
  await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
}

test.describe('Fuzzy Pay-Off tab', () => {
  test('Fuzzy Pay-Off tab renders NPV input fields', async ({ page }) => {
    await goToFinancials(page);
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();
    await expect(page.locator('#fpom-pess-tab')).toBeVisible();
    await expect(page.locator('#fpom-ml-tab')).toBeVisible();
    await expect(page.locator('#fpom-opt-tab')).toBeVisible();
  });

  test('entering valid NPVs shows result cards and Save button is enabled', async ({ page }) => {
    await goToFinancials(page);
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();

    await page.locator('#fpom-pess-tab').fill('1000000');
    await page.locator('#fpom-ml-tab').fill('3000000');
    await page.locator('#fpom-opt-tab').fill('6000000');

    // Results cards should appear
    await expect(page.getByText('Real Option Value (ROV)')).toBeVisible();
    await expect(page.getByText('Success Factor')).toBeVisible();
    await expect(page.getByText('Possibilistic Mean')).toBeVisible();

    const saveBtn = page.getByRole('button', { name: /^save$/i });
    await expect(saveBtn).toBeEnabled();
  });

  test('invalid inputs (pess > opt) shows validation error and disables Save', async ({ page }) => {
    await goToFinancials(page);
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();

    await page.locator('#fpom-pess-tab').fill('9000000');
    await page.locator('#fpom-ml-tab').fill('3000000');
    await page.locator('#fpom-opt-tab').fill('1000000');

    await expect(page.getByText(/pessimistic must be/i)).toBeVisible();
    const saveBtn = page.getByRole('button', { name: /^save$/i });
    await expect(saveBtn).toBeDisabled();
  });

  test('Save persists data across page reload', async ({ page }) => {
    await goToFinancials(page);
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();

    await page.locator('#fpom-pess-tab').fill('1000000');
    await page.locator('#fpom-ml-tab').fill('3000000');
    await page.locator('#fpom-opt-tab').fill('6000000');

    const saveBtn = page.getByRole('button', { name: /^save$/i });
    await saveBtn.click();

    // Reload and navigate back to the tab
    await page.goto(FINANCIALS_URL);
    await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();

    // Saved badge should appear (contains "Saved")
    await expect(page.getByText(/Saved \d/)).toBeVisible({ timeout: 8000 });
  });
});
