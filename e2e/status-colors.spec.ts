import { test, expect } from '@playwright/test';

import { contrastViolations } from './axe';

/** One status color per status, readable in the dark theme. */
test.describe('Status colors in the dark theme', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  });

  test('the flagship overview: the budget and status badges pass contrast', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    const main = page.getByRole('main');
    await expect(main.getByText('12.5% over plan', { exact: true })).toBeVisible();
    await expect(main.getByText('Active', { exact: true })).toBeVisible();
    expect(await contrastViolations(page, 'main')).toEqual([]);
  });

  test('the pipeline: every status badge passes contrast', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.getByRole('main').getByText('Red Flag', { exact: true }).filter({ visible: true }).first()).toBeVisible();
    expect(await contrastViolations(page, 'main')).toEqual([]);
  });
});
