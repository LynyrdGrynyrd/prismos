import { test, expect } from '@playwright/test';

import { contrastViolations } from './axe';

/** Red text and red fills pass WCAG AA in the dark theme (X-14). */

test.describe('Destructive colors in the dark theme', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  });

  test('the Clear All Data button', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Data Management' }).click();
    await expect(page.getByTestId('clear-all-btn')).toBeVisible();
    expect(await contrastViolations(page, '[role="tabpanel"]')).toEqual([]);
  });

  test('the idea form with errors', async ({ page }) => {
    await page.goto('/ideas');
    await page.getByRole('button', { name: 'Submit Idea' }).click();
    const dialog = page.getByRole('dialog', { name: 'Submit an Idea' });
    await dialog.getByRole('button', { name: 'Submit Idea' }).click();
    await expect(dialog.locator('p.text-destructive').first()).toBeVisible();
    expect(await contrastViolations(page, '[role="dialog"]')).toEqual([]);
  });

  test('the gate review form with errors (U-06)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/pipeline/proj-bio-tpe');
    await page.getByRole('main').getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(dialog.getByRole('alert').first()).toBeVisible();
    expect(await contrastViolations(page, '[role="dialog"]')).toEqual([]);
  });
});
