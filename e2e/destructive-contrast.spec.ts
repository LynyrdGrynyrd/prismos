import fs from 'node:fs';
import path from 'node:path';

import { test, expect, type Page } from '@playwright/test';

/** Red text and red fills pass WCAG AA in the dark theme (X-14). */
const AXE = fs.readFileSync(path.join(process.cwd(), 'node_modules/axe-core/axe.min.js'), 'utf8');

async function contrastViolations(page: Page, selector: string) {
  await page.evaluate(AXE);
  return page.evaluate(async (context) => {
    const { violations } = await window.axe.run(context, { runOnly: ['color-contrast'] });
    return violations.flatMap((violation) => violation.nodes.map((node) => node.target.join(' ')));
  }, selector);
}

declare global {
  interface Window {
    axe: typeof import('axe-core');
  }
}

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
});
