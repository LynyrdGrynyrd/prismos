import { test, expect } from '@playwright/test';

// U-24: money fields show grouped digits and still behave like number fields.
test('typing after Tab replaces a money amount, and saves it as a number', async ({ page }) => {
  await page.goto('/pipeline/proj-hffr-pa6/financials');
  const dev = page.getByLabel('Development Cost (D, $)');
  const comm = page.getByLabel('Commercialization Cost (C, $)');
  await expect(dev).toHaveValue('1,400,000');

  await dev.click();
  await page.keyboard.press('Tab');
  await expect(comm).toBeFocused();
  await page.keyboard.type('750000');
  await expect(comm).toHaveValue('750000');
  await page.keyboard.press('Tab');
  await dev.fill('2,000,000');
  await expect(dev).toHaveValue('2,000,000');
  await page.keyboard.press('Tab');
  await expect(comm).toHaveValue('750,000');

  await page.reload();
  await expect(page.getByLabel('Commercialization Cost (C, $)')).toHaveValue('750,000');
  await expect(page.getByLabel('Development Cost (D, $)')).toHaveValue('2,000,000');
});
