import { existsSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { collectErrors } from './page-errors';

declare global {
  interface Window {
    cspViolations: string[];
  }
}

// Runs against the production server (see playwright.config.ts). Guards against
// the Content-Security-Policy blocking every script, which leaves a page that
// never hydrates. Dev-mode tests can't see this.
test.describe('Production smoke', () => {
  for (const route of ['/', '/dashboard', '/pipeline', '/settings']) {
    test(`${route} hydrates with no CSP violations`, { tag: '@engines' }, async ({ page }) => {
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
      // A violation whose error the page catches (Zod's eval probe) logs nothing, so listen for the event.
      await page.addInitScript(() => {
        const reported: string[] = [];
        window.cspViolations = reported;
        document.addEventListener('securitypolicyviolation', (event) => reported.push(`${event.violatedDirective} ${event.blockedURI}`));
      });

      await page.goto(route);
      await page.waitForLoadState('networkidle');

      // The Next.js runtime defines window.next once its scripts have run.
      expect(await page.evaluate(() => 'next' in window)).toBe(true);
      expect(violations).toEqual([]);
      expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
      expect(failedRequests).toEqual([]);
    });
  }

  test('responses send HSTS and leak neither the server nor the nonce', async ({ request }) => {
    const response = await request.get('/dashboard');
    const headers = response.headers();

    // On its own domains Netlify sends its HSTS (one year, preload) in place of the app's.
    expect(['max-age=63072000; includeSubDomains', 'max-age=31536000; includeSubDomains; preload']).toContain(
      headers['strict-transport-security'],
    );
    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['x-nonce']).toBeUndefined();
  });

  test('methodology formulas render with KaTeX', async ({ page }) => {
    await page.goto('/methodology/ecv-standard');
    await expect(page.locator('.katex').first()).toBeVisible();
    await expect(page.locator('.katex-error')).toHaveCount(0);
  });

  // A server and browser that format a number differently fail hydration (React #418), as Fuzzy Pay-Off once did.
  test('every methodology page hydrates without a page error', { tag: '@engines' }, async ({ page }) => {
    const errors: string[] = [];
    collectErrors(page, errors);

    await page.goto('/methodology');
    const hrefs = await page.locator('main a[href^="/methodology/"]').evaluateAll((links) =>
      [...new Set(links.map((link) => link.getAttribute('href') ?? ''))],
    );
    expect(hrefs).toContain('/methodology/fuzzy-payoff');

    for (const href of hrefs) {
      await page.goto(href);
      await page.waitForLoadState('networkidle');
      expect(errors, href).toEqual([]);
    }
  });

  test('dashboard renders interactive content', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button').first()).toBeVisible();
  });

  test('robots.txt keeps every page out of search engines', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(await response.text()).toMatch(/User-Agent: \*\nDisallow: \//);
  });

  test('an unknown methodology page is a real 404', async ({ request }) => {
    expect((await request.get('/methodology/nope')).status()).toBe(404);
  });

  test('the share card has an absolute URL and no large image', async ({ page }) => {
    await page.goto('/');
    // A deployment sets PRISMOS_SITE_URL; unset, the card points at http://localhost:3000.
    const pattern = process.env.PLAYWRIGHT_BASE_URL ? /^https:\/\/[^/]+\/?$/ : /^https?:\/\/[^/]+\/?$/;
    expect(await page.locator('meta[property="og:url"]').getAttribute('content')).toMatch(pattern);
    expect(await page.locator('meta[name="twitter:card"]').getAttribute('content')).toBe('summary');
  });

  test('the image optimizer is off', async ({ request }) => {
    expect((await request.get('/_next/image?url=%2Ficon-512.png&w=640&q=75')).status()).toBe(404);
  });

  test('the standalone output ships neither sharp nor libvips', () => {
    test.skip(Boolean(process.env.PLAYWRIGHT_BASE_URL), 'reads the local build, not the deployment');
    expect(existsSync('.next/standalone/node_modules/@img')).toBe(false);
    expect(existsSync('.next/standalone/node_modules/sharp')).toBe(false);
  });
});
