import { test, expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

const FLAGSHIP = 'Halogen-Free Flame-Retardant PA6';

/** Opens the dashboard and waits until the app is saved in this browser. */
async function saveApp(page: Page) {
  await page.goto('/dashboard');
  await expect(page.locator('#tour-kpi-cards')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state), { timeout: 30_000 }).toBe('activated');
}

test.describe('Without a network', () => {
  test('the app opens every screen, a project never opened before and a reload', async ({ page, context }) => {
    test.setTimeout(90_000);
    await saveApp(page);
    const failed: string[] = [];
    page.on('pageerror', (error) => failed.push(error.message));
    // The CSP must accept the saved pages' scripts: their nonce travels with them.
    page.on('console', (msg) => /Content Security Policy|hydrat/i.test(msg.text()) && failed.push(msg.text()));
    await context.setOffline(true);

    const sidebar = page.getByRole('navigation', { name: 'Main navigation' });
    for (const name of ['Pipeline', 'Portfolio Review', 'Portfolio', 'Capacity', 'Scenarios', 'Strategy', 'Ideas', 'Methodology']) {
      await sidebar.getByRole('link', { name, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    }
    await page.getByRole('link', { name: /Calculators/ }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: 'Calculators', exact: true })).toBeVisible();
    await page.getByRole('complementary', { name: 'Sidebar' }).getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings', exact: true })).toBeVisible();

    await sidebar.getByRole('link', { name: 'Pipeline', exact: true }).click();
    await page.getByRole('row').filter({ hasText: FLAGSHIP }).getByText(FLAGSHIP).click();
    await expect(page.getByRole('heading', { level: 1, name: FLAGSHIP })).toBeVisible();
    await page.getByRole('navigation', { name: 'Project' }).getByRole('link', { name: 'PRISM' }).click();
    await expect(page.getByText('Total PRISM Score')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Total PRISM Score')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: FLAGSHIP })).toBeVisible();
    expect(failed).toEqual([]);
  });

  test('a page this browser has no copy of says so and leads back', async ({ page, context }) => {
    await saveApp(page);
    await context.setOffline(true);
    await page.goto('/methodology/npvi');
    await expect(page.getByRole('heading', { level: 1, name: 'You are offline' })).toBeVisible();
    await page.getByRole('link', { name: 'Open the dashboard' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  });

  test('a server that fails shows the saved page', async ({ page, context }) => {
    await saveApp(page);
    await context.route('**/dashboard', (route) => route.fulfill({ status: 503, contentType: 'text/html', body: '<h1>Service unavailable</h1>' }));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(page.locator('#tour-kpi-cards')).toBeVisible();
  });

  test('nothing from the API or the account pages is saved', async ({ page }) => {
    await saveApp(page);
    await page.goto('/api/health');
    await page.goto('/sign-in');
    await page.goto('/dashboard');
    const saved = await page.evaluate(async () => {
      const paths: string[] = [];
      for (const key of await caches.keys()) for (const request of await (await caches.open(key)).keys()) paths.push(new URL(request.url).pathname);
      return paths;
    });
    expect(saved.length).toBeGreaterThan(20);
    expect(saved.filter((path) => /^\/(api|sign-in|sign-up|auth)/.test(path))).toEqual([]);
  });

  test('a new build replaces the saved one on the next visit', async ({ page }) => {
    await saveApp(page);
    // Another deployment's copy, as this browser would hold it from last week.
    await page.evaluate(async () => {
      const old = await caches.open('app-last-week');
      await old.put('/dashboard', new Response('<h1>Last week</h1>', { headers: { 'Content-Type': 'text/html' } }));
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([expect.stringMatching(/^app-(?!last-week)/)]);
  });
});
