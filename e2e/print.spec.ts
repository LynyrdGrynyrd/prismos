import { test, expect, type Page } from '@playwright/test';

/** Print is always light: dark ink, whatever the screen theme. */
async function expectDarkInk(page: Page) {
  const channels = await page.locator('h1').evaluate((el) => getComputedStyle(el).color.match(/\d+/g)!.map(Number));
  expect(Math.max(...channels.slice(0, 3))).toBeLessThan(128);
}

test.describe('Print views', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  });

  test('a project opens a gate one-pager that prints without the app around it', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('link', { name: 'One-pager' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6\/one-pager$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Halogen-Free Flame-Retardant PA6' })).toBeVisible();
    const value = (term: string) => page.getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]');
    await expect(value('ECV (Gate 4)')).toHaveText('$8.1M');
    await expect(value('Biggest strength')).toHaveText(/^Product Advantage \(\+\d+\.\d\)$/);
    await expect(page.getByRole('heading', { name: 'Gate 4 Criteria' })).toBeVisible();
    const print = page.getByRole('button', { name: 'Print' });
    const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
    const projectNav = page.getByRole('navigation', { name: 'Project' });
    await expect(print).toBeVisible();
    await expect(sidebar).toBeVisible();
    await expect(projectNav).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(print).toBeHidden();
    await expect(sidebar).toBeHidden();
    await expect(projectNav).toBeHidden();
    await expectDarkInk(page);
  });

  test('the dashboard prints its KPIs and charts without the strip or the chips (U-17)', async ({ page }) => {
    await page.goto('/dashboard');
    const strip = page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' });
    const chips = page.getByRole('group', { name: 'Filter by innovation type' });
    const swatch = page.getByRole('list', { name: 'Status' }).locator('span[aria-hidden="true"]').first();
    await expect(strip).toBeVisible();
    await expect(chips).toBeVisible();
    await expect(swatch).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(strip).toBeHidden();
    await expect(chips).toBeHidden();
    await expectDarkInk(page);
    // The legend swatches are backgrounds, which browsers drop in print unless asked.
    expect(await swatch.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe('exact');
    // A chart card never splits across pages.
    for (const title of ['Stage Funnel', 'Innovation Mix', 'Portfolio Map']) {
      const card = page.getByRole('heading', { name: title, exact: true }).locator('xpath=ancestor::div[contains(@class,"border-border/60")][1]');
      expect(await card.evaluate((el) => getComputedStyle(el).breakInside), title).toBe('avoid');
    }
  });

  for (const theme of ['light', 'dark']) {
    test(`the dashboard prints on 2 pages or fewer from the ${theme} theme (U-17)`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/dashboard');
      await expect(page.locator('#tour-bubble-chart svg.recharts-surface')).toBeVisible();
      await page.waitForLoadState('networkidle');
      const pdf = await page.pdf({ format: 'Letter' });
      expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBeLessThanOrEqual(2);
    });
  }

  test('the portfolio opens a review pack ranked by PI that prints its figures', async ({ page }) => {
    await page.goto('/portfolio');
    await page.getByRole('link', { name: 'Review pack' }).click();
    await expect(page).toHaveURL(/\/portfolio\/review$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Portfolio Review' })).toBeVisible();
    await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText('PCR-Ready Color Concentrate');
    await expect(page.getByRole('figure')).toHaveCount(3);
    const tableToggle = page.getByRole('button', { name: 'Table' }).first();
    await expect(tableToggle).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(tableToggle).toBeHidden();
    await expectDarkInk(page);
    // The OKR bars are backgrounds, which browsers drop in print unless asked.
    const bar = page.getByRole('list', { name: 'OKRs' }).locator('span[aria-hidden="true"]').first();
    expect(await bar.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe('exact');
  });
});
