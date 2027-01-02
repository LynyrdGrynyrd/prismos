import { test, expect } from '@playwright/test';

const FLAGSHIP = '/pipeline/proj-hffr-pa6';

test('every screen has one name: in the sidebar, in its heading and in the browser tab', { tag: '@engines' }, async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/dashboard');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const navLinks = await nav.getByRole('link').evaluateAll((els) => els.map((el) => [el.textContent ?? '', el.getAttribute('href') ?? '']));
  expect(navLinks.map(([, href]) => href)).toEqual([
    '/dashboard', '/pipeline', '/portfolio/review',
    '/portfolio', '/capacity', '/scenarios', '/strategy', '/ideas',
    '/methodology',
  ]);
  const settingsLink = page.getByRole('link', { name: 'Settings' });
  await expect(settingsLink).toHaveAttribute('href', '/settings');
  for (const [name = '', href = ''] of [...navLinks, ['Settings', '/settings']]) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 }), href).toHaveText(name);
    await expect(page, href).toHaveTitle(`${name} | Pippin`);
    await expect(page.locator('[data-sidebar="sidebar"] [aria-current="page"]'), href).toHaveText(name);
  }
});

for (const { width, height, theme } of [
  { width: 1280, height: 900, theme: 'light' },
  { width: 375, height: 812, theme: 'dark' },
]) {
  test(`the tour walks the sample project at ${width}px, each step beside something in view`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.setViewportSize({ width, height });
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Take a Tour' }).click();

    const steps = [
      ['', 'ecv'],
      ['/prism', 'prism-score'],
      ['', 'gate-reviews'],
      ['/one-pager', 'print'],
    ];
    const popover = page.getByRole('dialog');
    for (const [i, [path, target]] of steps.entries()) {
      await expect(popover).toContainText(`${i + 1} of ${steps.length}`);
      await expect(page).toHaveURL(`${FLAGSHIP}${path}?tour=${i + 1}`);
      const lit = page.locator('.driver-active-element');
      await expect(lit).toHaveAttribute('data-tour', target!);
      await expect(lit).toBeInViewport({ ratio: 0.9 });
      await expect(popover).toBeInViewport({ ratio: 1 });
      const [a, b] = [(await lit.boundingBox())!, (await popover.boundingBox())!];
      const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
      expect(apart, `step ${i + 1} covers what it points at`).toBe(true);
      await popover.getByRole('button', { name: i === steps.length - 1 ? 'Finish' : 'Next' }).click();
    }
    await expect(popover).toHaveCount(0);
    await expect(page).toHaveURL(`${FLAGSHIP}/one-pager`);
    await page.goBack();
    await expect(popover).toContainText('3 of 4');
    expect(errors).toEqual([]);
  });
}

test('high contrast keeps the bars, the chosen score, the open tab and the focus ring', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  const paint = (el: Element) => getComputedStyle(el).backgroundColor;
  await page.goto('/portfolio');
  const bar = page.getByRole('link', { name: /Scoping/ }).locator('[aria-hidden]');
  const canvas = await page.locator('body').evaluate(paint);
  expect(await bar.evaluate(paint)).not.toBe(canvas);

  await page.goto(`${FLAGSHIP}/prism`);
  const chosen = page.locator('[role="toolbar"] [aria-pressed="true"]').first();
  const other = page.locator('[role="toolbar"] [aria-pressed="false"]').first();
  expect(await chosen.evaluate(paint)).not.toBe(await other.evaluate(paint));
  const tabs = page.getByRole('tablist').first();
  expect(await tabs.locator('[aria-selected="true"]').evaluate(paint)).not.toBe(await tabs.locator('[aria-selected="false"]').first().evaluate(paint));
  await chosen.focus();
  await page.keyboard.press('ArrowRight');
  const ring = await page.locator(':focus').evaluate((el) => getComputedStyle(el).outlineWidth + getComputedStyle(el).outlineStyle);
  expect(ring).toBe('3pxsolid');
});
