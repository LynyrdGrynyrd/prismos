import { test, expect, type Page } from '@playwright/test';

// U-10: no page scrolls sideways at the widths people use (WCAG 1.4.10 reflow).
// Wide content (a formula, a tab list, a table) scrolls in its own region instead.
const FLAGSHIP = '/pipeline/proj-hffr-pa6';
const CASES = [
  { route: '/pipeline', width: 375 },
  { route: '/pipeline', width: 768 },
  { route: '/methodology/prism', width: 390 },
  { route: '/', width: 320 },
  { route: '/', width: 375 },
  { route: FLAGSHIP, width: 320 },
  { route: `${FLAGSHIP}/prism`, width: 320 },
  { route: `${FLAGSHIP}/financials`, width: 320 },
  { route: '/scenarios', width: 320 },
  { route: '/portfolio/review', width: 320 },
];

async function sidewaysScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const { route, width } of CASES) {
  test(`${route} does not scroll sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await sidewaysScroll(page)).toBe(0);
  });
}

test('the PRISM page title wraps instead of cutting off at 768px', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`${FLAGSHIP}/prism`);
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toBeVisible();
  expect(await h1.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('the Gate Reviews header wraps instead of overflowing at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(FLAGSHIP);
  await expect(page.getByRole('status').filter({ hasText: 'Brief complete' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New Review' })).toBeVisible();
  const row = page.getByRole('heading', { name: 'Gate Reviews', level: 2 }).locator('xpath=../..');
  expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('the landing header keeps Launch App at 375px, with GitHub as a named icon', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/');
  const launch = page.getByRole('banner').getByRole('link', { name: 'Launch App' });
  await expect(launch).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('banner').getByRole('link', { name: 'GitHub' })).toBeInViewport({ ratio: 1 });
});

test('the PRISM formula scrolls in its own named region at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/methodology/prism');
  const formula = page.getByRole('region', { name: 'Formula' }).first();
  await expect(formula).toBeVisible();
  await formula.focus();
  await expect(formula).toBeFocused();
});
