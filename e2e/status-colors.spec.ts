import { test, expect } from '@playwright/test';

import { contrastViolations } from './axe';

/** One status color per status, readable in the dark theme (U-28). */
test.describe('Status colors in the dark theme', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  });

  test('the flagship overview: budget and status badges share the neutral fill and pass contrast', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    const main = page.getByRole('main');
    const budget = main.getByText(/^Under Budget/);
    const status = main.getByText('Active', { exact: true });
    await expect(budget).toBeVisible();

    const fill = (el: Element) => getComputedStyle(el).backgroundColor;
    expect(await budget.evaluate(fill)).toBe(await status.evaluate(fill));
    expect(await contrastViolations(page, 'main')).toEqual([]);
  });

  test('the pipeline: every status badge passes contrast', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.getByRole('main').getByText('Red Flag', { exact: true }).first()).toBeVisible();
    expect(await contrastViolations(page, 'main')).toEqual([]);
  });
});
