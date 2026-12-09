import { test, expect } from '@playwright/test';

// Runs against the production server (see playwright.config.ts). Guards against
// the Content-Security-Policy blocking every script, which leaves a page that
// never hydrates. Dev-mode tests can't see this.
test.describe('Production smoke', () => {
  for (const route of ['/', '/dashboard', '/pipeline', '/settings']) {
    test(`${route} hydrates with no CSP violations`, async ({ page }) => {
      const violations: string[] = [];
      const failedRequests: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error' && /Content Security Policy/i.test(msg.text())) {
          violations.push(msg.text());
        }
      });
      page.on('response', (res) => {
        if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
      });

      await page.goto(route);
      await page.waitForLoadState('networkidle');

      // The Next.js runtime defines window.next once its scripts have run.
      expect(await page.evaluate(() => 'next' in window)).toBe(true);
      expect(violations).toEqual([]);
      expect(failedRequests).toEqual([]);
    });
  }

  test('methodology formulas render with KaTeX', async ({ page }) => {
    await page.goto('/methodology/ecv-standard');
    await expect(page.locator('.katex').first()).toBeVisible();
    await expect(page.locator('.katex-error')).toHaveCount(0);
  });

  test('dashboard renders interactive content', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button').first()).toBeVisible();
  });
});
