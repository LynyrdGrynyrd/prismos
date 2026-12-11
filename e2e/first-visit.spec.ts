import { test, expect } from '@playwright/test';
import { contrastViolations } from './axe';

// U-18: one slim first-visit strip; the KPIs start within the first screen.
test.describe('First-visit strip', () => {
  // The spec's 200px leaves ~48px for the strip; its agreed content needs ~150px at 375 (710px before U-18).
  test('at 375px the KPI row starts within 350px of the page top', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/dashboard');
    const kpis = page.locator('#tour-kpi-cards');
    await expect(kpis).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' })).toBeVisible();
    const offset = await page.evaluate(() => {
      const main = document.querySelector('main');
      const row = document.getElementById('tour-kpi-cards');
      if (!main || !row) throw new Error('main or KPI row missing');
      return row.getBoundingClientRect().top - main.getBoundingClientRect().top;
    });
    expect(offset).toBeLessThanOrEqual(350);
  });

  test('at 1440px the strip is one line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dashboard');
    const strip = page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' });
    await expect(strip).toBeVisible();
    const box = await strip.boundingBox();
    expect(box?.height ?? Infinity).toBeLessThanOrEqual(48);
  });

  for (const theme of ['light', 'dark']) {
    test(`the strip passes contrast in the ${theme} theme`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
      await page.goto('/dashboard');
      const strip = page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' });
      await expect(strip).toBeVisible();
      await expect(page.locator('html')).toHaveClass(new RegExp(theme === 'dark' ? '\\bdark\\b' : '^(?!.*\\bdark\\b)'));
      await strip.evaluate((el) => el.setAttribute('data-axe-target', ''));
      expect(await contrastViolations(page, '[data-axe-target]')).toEqual([]);
    });
  }

  test('Dismiss hides the strip for good and hands focus to the heading', async ({ page }) => {
    await page.goto('/dashboard');
    const strip = page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' });
    await strip.getByRole('button', { name: 'Dismiss' }).click();
    await expect(strip).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Portfolio Dashboard' })).toBeFocused();
    await page.reload();
    await expect(page.locator('#tour-kpi-cards')).toBeVisible();
    await expect(page.getByText('Sample data: Specialty Materials.')).toHaveCount(0);
  });
});
