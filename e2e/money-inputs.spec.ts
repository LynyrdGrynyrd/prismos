import { test, expect } from '@playwright/test';

// Money fields show grouped digits and still behave like number fields.
test('typing after Tab replaces a money amount, and saves it as a number', async ({ page }) => {
  await page.goto('/pipeline/proj-hffr-pa6/financials');
  const estimate = page.getByLabel('Development estimate (D, $)');
  const spent = page.getByLabel('Development spent ($)');
  await expect(estimate).toHaveValue('1,400,000');

  await estimate.click();
  await page.keyboard.press('Tab');
  await expect(spent).toBeFocused();
  await page.keyboard.type('750000');
  await expect(spent).toHaveValue('750000');
  await page.keyboard.press('Tab');
  await estimate.fill('2,000,000');
  await expect(estimate).toHaveValue('2,000,000');
  await page.keyboard.press('Tab');
  await expect(spent).toHaveValue('750,000');

  await page.reload();
  await expect(spent).toHaveValue('750,000');
  await expect(estimate).toHaveValue('2,000,000');
});

test('an amount still being typed is saved when the page closes', async ({ page }) => {
  await page.goto('/pipeline/proj-hffr-pa6/financials');
  const estimate = page.getByLabel('Development estimate (D, $)');
  await expect(estimate).toHaveValue('1,400,000');
  await estimate.fill('1,550,000');
  await expect(estimate).toBeFocused();
  await page.reload();
  await expect(estimate).toHaveValue('1,550,000');
});
