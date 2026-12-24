import { test, expect, type Page } from '@playwright/test';
import { contrastViolations } from './axe';

/** The server sends the calculator drawn, so a click can come before React answers it: click until it opens. */
async function openCriterion(page: Page) {
  const factor = page.getByText('Unique features or functionality', { exact: true });
  await expect(async () => {
    if (!(await factor.isVisible())) await page.getByRole('button', { name: /Product Advantage/ }).click();
    await expect(factor).toBeVisible({ timeout: 1000 });
  }).toPass();
}

// P-11: the methodology PRISM calculator uses the shared score buttons and the theme tokens.
for (const theme of ['light', 'dark'] as const) {
  test(`the PRISM calculator passes color contrast in the ${theme} theme, a criterion open`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.goto('/methodology/prism');
    await openCriterion(page);
    expect(await contrastViolations(page, '#calculator')).toEqual([]);
  });
}

test('the PRISM calculator fits a 375px screen with a criterion open', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/methodology/prism');
  await openCriterion(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('a focused criterion shows a focus ring in the dark theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/methodology/prism');
  const trigger = page.getByRole('button', { name: /Market Attractiveness/ });
  await trigger.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  expect(await trigger.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none');
});
