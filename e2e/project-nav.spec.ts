import { test, expect } from '@playwright/test';

const NAME = 'Halogen-Free Flame-Retardant PA6';
const ROUTES = [
  { path: '/pipeline/proj-hffr-pa6', current: 'Overview' },
  { path: '/pipeline/proj-hffr-pa6/prism', current: 'PRISM' },
  { path: '/pipeline/proj-hffr-pa6/financials', current: 'Financials' },
  { path: '/pipeline/proj-hffr-pa6/one-pager', current: 'One-pager' },
];

test.describe('Project sub-navigation', () => {
  for (const { path, current } of ROUTES) {
    test(`${current} opens with the project header and marks its own link`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(NAME);
      const nav = page.getByRole('navigation', { name: 'Project' });
      await expect(nav.getByRole('link')).toHaveText(['Overview', 'PRISM', 'Financials', 'One-pager']);
      await expect(nav.locator('[aria-current="page"]')).toHaveText(current);
      await expect(page.getByRole('main').getByRole('link', { name: 'Pipeline', exact: true })).toHaveAttribute('href', '/pipeline');
    });
  }

  test('from the h1, Tab reaches Financials within 3 stops', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('heading', { level: 1 }).evaluate((h1) => {
      h1.setAttribute('tabindex', '-1');
      (h1 as HTMLElement).focus();
    });

    const stops: string[] = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
    }
    expect(stops).toContain('Financials');
  });

  test('the nav links move between the four pages', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    const nav = page.getByRole('navigation', { name: 'Project' });

    await nav.getByRole('link', { name: 'Financials' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6\/financials$/);
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Financials');
    await nav.getByRole('link', { name: 'PRISM' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6\/prism$/);
    await nav.getByRole('link', { name: 'Overview' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6$/);
  });

  test('the tabs sit at the same height on every page, with or without page actions', async ({ page }) => {
    const tops: number[] = [];
    for (const { path, current } of ROUTES) {
      await page.goto(path);
      const link = page.getByRole('navigation', { name: 'Project' }).getByRole('link', { name: current });
      await expect(link).toHaveAttribute('aria-current', 'page');
      const box = await link.boundingBox();
      if (!box) throw new Error(`no box for the ${current} tab`);
      tops.push(Math.round(box.y));
    }
    expect(new Set(tops).size).toBe(1);
  });
});
