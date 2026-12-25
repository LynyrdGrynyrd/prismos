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

  // A section title's rule is a border, which prints; a background rule would be dropped.
  test("the one-pager's section titles print their rule", async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    const title = page.getByRole('heading', { level: 2, name: 'Decision' });
    await expect(title).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    const rule = await title.evaluate((el) => {
      const after = getComputedStyle(el, '::after');
      return { width: after.borderTopWidth, style: after.borderTopStyle };
    });
    expect(rule).toEqual({ width: '1px', style: 'solid' });
  });

  test('a project opens a gate one-pager that prints without the app around it', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('link', { name: 'One-pager' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6\/one-pager$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Halogen-Free Flame-Retardant PA6' })).toBeVisible();
    const value = (term: string) => page.getByText(term, { exact: true }).locator('xpath=following-sibling::dd[1]');
    // The flagship is in Testing, so its next review is Gate 5, with Gate 5's ECV.
    await expect(page.getByText(/^Gate 5 Review · Testing · /)).toBeVisible();
    await expect(value('ECV (Gate 5)')).toHaveText(/^\$\d+(\.\d)?[KM]$/);
    await expect(page.getByText('ECV (Gate 4)', { exact: true })).toHaveCount(0);
    await expect(value('Biggest strength')).toHaveText(/^Product Advantage \(\+\d+\.\d\)$/);
    await expect(page.getByRole('heading', { name: 'Gate 5 Criteria' })).toBeVisible();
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
    // No dark background behind the page in print, though the screen theme is dark.
    const background = await page.locator('article').evaluate((el) => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const color = getComputedStyle(node).backgroundColor;
        if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color.match(/\d+/g)!.slice(0, 3).map(Number);
      }
      return [255, 255, 255];
    });
    expect(Math.min(...background)).toBeGreaterThan(200);
  });

  test('the one-pager is one page, for the flagship and for a project with next to nothing entered', async ({ page }) => {
    const pages = async (format: 'Letter' | 'A4') =>
      ((await page.pdf({ format })).toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;
    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    await expect(page.getByText(/^Flame-retardant nylon 6 compound without halogens/)).toBeVisible();
    await expect(page.getByText('Lead: Tomás Herrera · Sponsor: VP Mobility & Electrification')).toBeVisible();
    await expect(page.getByRole('region', { name: 'The Ask' })).toHaveText(/Money for Launch\$900K.*6 months, until Sep 15, 2027/);
    await expect(page.getByRole('region', { name: 'Decision' }).getByRole('listitem').first()).toBeVisible();
    for (const format of ['Letter', 'A4'] as const) expect(await pages(format), format).toBe(1);

    // The project with the most to say about why it is on the agenda.
    await page.goto('/pipeline/proj-chem-recycled-pe/one-pager');
    await expect(page.getByRole('region', { name: 'Signals' }).getByRole('listitem')).toHaveCount(8);
    for (const format of ['Letter', 'A4'] as const) expect(await pages(format), format).toBe(1);

    await page.goto('/pipeline');
    await page.getByRole('button', { name: /Add Project/ }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill('Bare Project');
    await dialog.getByPlaceholder('Lead name').fill('A. Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('A. Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('One line about it.');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Bare Project' })).toBeVisible();
    await page.getByRole('link', { name: 'One-pager' }).click();
    await expect(page.getByRole('region', { name: 'Decision' }).getByRole('listitem').first()).toBeVisible();
    // Nothing entered, nothing printed about it.
    await expect(page.getByRole('region', { name: /Risks|Qualification|Eco|Supply/ })).toHaveCount(0);
    for (const format of ['Letter', 'A4'] as const) expect(await pages(format), format).toBe(1);
  });

  test('a project page prints its name, its chosen scores in full, and no card over another', async ({ page }) => {
    for (const path of ['', '/prism', '/financials']) {
      await page.goto(`/pipeline/proj-hffr-pa6${path}`);
      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('heading', { level: 1, name: 'Halogen-Free Flame-Retardant PA6' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Project' })).toBeHidden();
      await page.emulateMedia({ media: 'screen' });
    }
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    const chosen = page.getByRole('button', { name: /^Score \d+ of 10$/, pressed: true }).first();
    await expect(chosen).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    expect(await chosen.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe('exact');
    // Chromium lays a grid row that runs over a page break over the next one.
    const columns = page.getByRole('region', { name: /PRISM card$/ }).locator('xpath=ancestor::div[contains(@class, "lg:grid-cols")][1]');
    await expect(columns).toHaveCSS('display', 'block');
  });

  test('the one-pager lists a project\'s overdue condition and its next review date', async ({ page }) => {
    await page.goto('/pipeline/proj-chem-recycled-pe/one-pager');
    const conditions = page.getByText('Conditions', { exact: true }).locator('xpath=following-sibling::dd[1]');
    await expect(conditions).toContainText('Plant trial at flexible-packaging converter');
    await expect(conditions).toContainText('Priya Natarajan · Due Sep 30, 2026');
    await expect(conditions).toContainText('Overdue');
    const nextReview = page.getByText('Next review', { exact: true }).locator('xpath=following-sibling::dd[1]');
    await expect(nextReview).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  });

  test('the dashboard prints what needs a decision, without the strip', async ({ page }) => {
    await page.goto('/dashboard');
    const strip = page.getByRole('status').filter({ hasText: 'Sample data: Specialty Materials.' });
    await expect(strip).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(strip).toBeHidden();
    await expect(page.getByRole('list', { name: 'Projects to review' })).toBeVisible();
    await expectDarkInk(page);
  });

  test('the Portfolio page prints its charts whole, without the chips', async ({ page }) => {
    await page.goto('/portfolio');
    const chips = page.getByRole('group', { name: 'Filter by innovation type' });
    const swatch = page.getByRole('list', { name: 'Status' }).locator('span[aria-hidden="true"]').first();
    await expect(chips).toBeVisible();
    await expect(swatch).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(chips).toBeHidden();
    // The legend swatches are backgrounds, which browsers drop in print unless asked.
    expect(await swatch.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe('exact');
    // A chart card never splits across pages.
    for (const title of ['Stage Funnel', 'Innovation Mix', 'Portfolio Map']) {
      const card = page.getByRole('heading', { name: title, exact: true }).locator('xpath=..');
      expect(await card.evaluate((el) => getComputedStyle(el).breakInside), title).toBe('avoid');
    }
  });

  const pages = async (page: Page, format: 'Letter' | 'A4' = 'Letter') =>
    ((await page.pdf({ format })).toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length;

  // Chrome counts the pages before a chart hears of its new width. A chart that grew on hearing it
  // pushed the last cards onto a page that never printed; laid out for print beforehand, it was counted.
  for (const format of ['Letter', 'A4'] as const) {
    test(`the Portfolio page prints down to its last card on ${format}, with the whole roadmap`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/portfolio');
      await expect(page.getByRole('heading', { name: 'Track Record' })).toBeVisible();
      await expect(page.locator('.recharts-surface').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const straight = await pages(page, format);

      await page.emulateMedia({ media: 'print' });
      await page.setViewportSize({ width: format === 'Letter' ? 720 : 698, height: 960 });
      const roadmap = page.getByRole('region', { name: 'Product roadmap' });
      expect(await roadmap.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      expect(await pages(page, format)).toBe(straight);
    });
  }

  for (const theme of ['light', 'dark']) {
    test(`the dashboard prints on 2 pages or fewer from the ${theme} theme`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto('/dashboard');
      await expect(page.getByRole('list', { name: 'Projects to review' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await pages(page)).toBeLessThanOrEqual(2);
    });
  }

  // On screen the pack fills a projector; on paper it is still two Letter pages.
  for (const width of [375, 1280, 1920]) {
    test(`the review pack prints on two pages from a ${width}px screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/portfolio/review');
      await expect(page.locator('.recharts-surface').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      if (width === 1920) {
        const [article, main] = await Promise.all([page.locator('article').boundingBox(), page.locator('main').boundingBox()]);
        expect(article!.width).toBeGreaterThan(1500);
        expect(main!.x + main!.width).toBeLessThanOrEqual(1920);
      }
      expect(await pages(page)).toBe(2);
    });
  }

  test('the portfolio opens a review pack ranked by PI that prints its figures', async ({ page }) => {
    await page.goto('/portfolio');
    await page.getByRole('main').getByRole('link', { name: 'Portfolio Review' }).click();
    await expect(page).toHaveURL(/\/portfolio\/review$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Portfolio Review' })).toBeVisible();
    await expect(page.getByRole('table').getByRole('row').nth(1)).toContainText('PCR-Ready Color Concentrate');
    await expect(page.getByRole('link', { name: 'PCR-Ready Color Concentrate' })).toHaveAttribute('href', '/pipeline/proj-pcr-color-concentrate');
    await expect(page.getByRole('figure')).toHaveCount(3);
    const tableToggle = page.getByRole('button', { name: 'Table' }).first();
    await expect(tableToggle).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(tableToggle).toBeHidden();
    await expectDarkInk(page);
    // The OKR bars are backgrounds, which browsers drop in print unless asked.
    const bar = page.getByRole('list', { name: /Project Behind/ }).locator('span[aria-hidden="true"]').first();
    expect(await bar.evaluate((el) => getComputedStyle(el).printColorAdjust)).toBe('exact');
  });
});
