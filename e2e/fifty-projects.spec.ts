import { test, expect, type Page } from '@playwright/test';

const COLUMNS =
  'name,description,stage,gate_number,status,innovation_type,trl,sponsor,lead,expected_revenue,development_cost,validation_cost,commercialization_cost,feasibility_cost,resources_remaining,prob_technical_success,prob_commercial_success,prob_market_validation,prob_feasibility';
const STAGES = [['discovery', 1], ['scoping', 1], ['business-case', 2], ['development', 3], ['testing', 4]] as const;
const LONG = 'Second-Generation Hydrolysis-Resistant and Laser-Weldable Glass-Fiber-Reinforced PBT Compound for High-Voltage Connectors';

/** Fifty projects: 10 per stage, every tenth killed and every tenth after it completed. */
const CSV = [
  COLUMNS,
  ...Array.from({ length: 50 }, (_, i) => {
    const [stage, gate] = STAGES[i % 5]!;
    const status = i % 10 === 8 ? 'killed' : i % 10 === 9 ? 'completed' : 'active';
    const name = i === 3 ? LONG : `Compound ${String(i + 1).padStart(2, '0')}`;
    // Every third project loses money: a small payoff against the same costs.
    const revenue = i % 3 === 0 ? 1_000_000 : 20_000_000;
    return [name, `Grade ${i + 1}`, stage, gate, status, 'adjacent', i % 2 ? 4 : '', 'VP Compounds', 'Ana Lead', revenue, 1_000_000, 500_000, 800_000, 50_000, 500_000, 0.6, 0.6, 0.8, 0.7].join(',');
  }),
].join('\n');

/** Imports the fifty projects over the sample data. */
async function importFifty(page: Page) {
  // Let the first-visit seed finish, or it could land on top of the import.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await page.getByTestId('import-csv-file-input').setInputFiles({ name: 'fifty.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.getByText(/Imported from CSV: 50 projects/)).toBeVisible();
}

const rows = (page: Page) => page.locator('tbody tr');
const count = (page: Page) => page.getByRole('main').getByRole('status').filter({ hasText: / of 50 projects/ });

async function choose(page: Page, filter: string, option: string) {
  await page.getByRole('main').locator('button[aria-haspopup="menu"]', { hasText: filter }).click();
  await page.getByRole('menuitemcheckbox', { name: option }).click();
  await page.keyboard.press('Escape');
}

test.describe('Fifty projects', () => {
  test('a filtered, searched and sorted pipeline comes back after opening a project, on reload and from its link', async ({ page, context }) => {
    await importFifty(page);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Pipeline' }).click();
    await expect(count(page)).toHaveText('40 of 50 projects');

    await choose(page, 'Stage', 'Development');
    await page.getByPlaceholder('Search projects...').fill('compound');
    await page.getByRole('button', { name: 'ECV', exact: true }).click();
    await page.getByRole('button', { name: 'ECV', exact: true }).click();
    // Ten in Development, five of them killed; the search is of name, sponsor and lead.
    await expect(count(page)).toHaveText('5 of 50 projects');
    const listed = await rows(page).allInnerTexts();
    const address = page.url();

    await rows(page).nth(1).getByRole('link').click();
    await expect(page).toHaveURL(/\/pipeline\/[0-9a-f-]{36}$/);
    await page.goBack();
    await expect(count(page)).toHaveText('5 of 50 projects');
    expect(page.url()).toBe(address);
    expect(await rows(page).allInnerTexts()).toEqual(listed);
    await expect(page.getByPlaceholder('Search projects...')).toHaveValue('compound');
    await expect(page.getByRole('columnheader', { name: 'ECV' })).toHaveAttribute('aria-sort', 'descending');

    await page.reload();
    await expect(rows(page)).toHaveCount(5);
    expect(await rows(page).allInnerTexts()).toEqual(listed);

    const copied = await context.newPage();
    await copied.goto(address);
    await expect(rows(copied)).toHaveCount(5);

    await page.getByRole('button', { name: /^Show \d killed or completed$/ }).click();
    await expect(count(page)).toHaveText('10 of 50 projects');
    await page.goto('/pipeline?status=killed');
    await expect(count(page)).toHaveText('5 of 50 projects');
  });

  test('the table keeps its header in view and names to two lines, with no sideways scroll at any width', async ({ page }) => {
    await importFifty(page);
    for (const [width, height, columns] of [[1920, 1080, 9], [1280, 800, 9], [768, 900, 5], [375, 800, 3], [320, 700, 3]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/pipeline');
      await expect(rows(page)).toHaveCount(40);
      const fit = await page.evaluate(() => {
        const table = document.querySelector('table')!;
        const card = table.parentElement!.getBoundingClientRect();
        const names = [...table.querySelectorAll<HTMLElement>('tbody a')];
        return {
          page: document.documentElement.scrollWidth - window.innerWidth,
          past: Math.max(0, Math.round(table.getBoundingClientRect().right - card.right)),
          lines: Math.max(...names.map((name) => Math.round(name.clientHeight / parseFloat(getComputedStyle(name).lineHeight)))),
          name: Math.round(names[0]!.closest('td')!.getBoundingClientRect().width),
        };
      });
      expect(fit, `${width}px`).toMatchObject({ page: 0, past: 0, lines: 2 });
      if (width >= 1280) expect(fit.name).toBeGreaterThanOrEqual(260);
      await expect(page.getByRole('columnheader')).toHaveCount(columns);
      for (const name of ['Name', 'ECV', 'PI']) await expect(page.getByRole('columnheader', { name, exact: true })).toBeVisible();

      const row = rows(page).nth(1);
      await expect(row.getByText(/^(Discovery|Scoping|Business Case|Development|Testing)$/).filter({ visible: true })).toHaveCount(1);
      await rows(page).nth(35).scrollIntoViewIfNeeded();
      await expect(page.getByRole('columnheader', { name: 'ECV' })).toBeInViewport({ ratio: 1 });
    }
  });

  test('a Ctrl-click opens a project in a tab named after it, and keeps the pipeline', async ({ page, context }) => {
    await importFifty(page);
    await page.goto('/pipeline');
    for (const target of [page.getByRole('link', { name: 'Compound 02' }), rows(page).filter({ hasText: 'Compound 06' }).getByRole('cell').last()]) {
      const opening = context.waitForEvent('page');
      await target.click({ modifiers: ['ControlOrMeta'] });
      const tab = await opening;
      await expect(tab.getByRole('heading', { level: 1 })).toHaveText(/^Compound 0[26]$/);
      // The route's own title arrives after the page: the name must outlast it.
      await tab.waitForLoadState('networkidle');
      await expect(tab).toHaveTitle(/^Compound 0[26] \| PrismOS$/);
      await tab.reload();
      await tab.waitForLoadState('networkidle');
      await expect(tab).toHaveTitle(/^Compound 0[26] \| PrismOS$/);
    }
    await expect(page).toHaveURL(/\/pipeline$/);
  });

  test('a column says what it means in readable text that stays on the screen', async ({ page }) => {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/pipeline');
      for (const name of width === 1280 ? ['Ps (PRISM estimate)', 'ECV', 'PI'] : ['ECV', 'PI']) {
        await page.getByRole('button', { name: `About ${name}`, exact: true }).click();
        const tip = page.locator('[data-radix-popper-content-wrapper] > div');
        await expect(tip).toBeVisible();
        const box = (await tip.boundingBox())!;
        expect(box.width).toBeLessThanOrEqual(320);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await expect(tip).toHaveCSS('text-transform', 'none');
        await expect(tip).toHaveCSS('white-space', 'normal');
        await page.keyboard.press('Escape');
        await expect(tip).toHaveCount(0);
      }
    }
  });

  test('the matrix links to the rating it needs, and shows the project once it has both', async ({ page }) => {
    await importFifty(page);
    for (const technology of ['New to us', 'Base: in our products today']) {
      await page.goto('/portfolio');
      const matrix = page.getByRole('figure', { name: /Newness Ratings?$/ });
      await matrix.getByRole('link').first().click();
      const field = page.getByRole('combobox', { name: 'Technology newness' });
      await expect(field).toBeFocused();
      await page.keyboard.press('Enter');
      await page.getByRole('option', { name: technology }).click();
      await page.getByRole('combobox', { name: 'Market newness' }).click();
      await page.getByRole('option', { name: 'New to us' }).click();
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Project updated')).toBeVisible();
    }
    const name = (await page.getByRole('heading', { level: 1 }).textContent())!;
    await page.reload();
    await expect(page.getByText('Technology newness').locator('xpath=following-sibling::dd[1]')).toHaveText('Base');

    await page.goto('/portfolio');
    const matrix = page.getByRole('figure', { name: /High-Risk Zones?$/ });
    await expect(matrix.getByRole('img', { name: new RegExp(`^${name}: `) })).toBeVisible();
  });
});
