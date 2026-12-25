import { readFile } from 'node:fs/promises';
import { test, expect, type Page } from '@playwright/test';

import { exportToJson } from '@/composition/data/import-export';
import { largePortfolio } from '@/composition/testing/fixtures/large-portfolio';
import { collectErrors } from './page-errors';

const PROJECT = 'proj-hffr-pa6';

/** One stored list or record, as this browser keeps it. */
const stored = <T,>(page: Page, key: string): Promise<T> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const storedProject = async (page: Page) =>
  (await stored<{ id: string; status: string; financials: { devCost: number; validationCost: number } }[]>(page, 'prismos-prism-projects')).find(
    ({ id }) => id === PROJECT,
  );

async function setCost(page: Page, label: string, amount: string): Promise<void> {
  const input = page.getByLabel(label);
  await input.fill(amount);
  await input.blur();
}

test.describe('Two tabs on one browser', () => {
  let first: Page;
  let second: Page;
  const errors: string[] = [];

  test.beforeEach(async ({ context, page }) => {
    errors.length = 0;
    first = page;
    await first.goto('/dashboard');
    await expect(first.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    second = await context.newPage();
    for (const tab of [first, second]) collectErrors(tab, errors);
  });
  test.afterEach(() => expect(errors).toEqual([]));

  test('edits to one project from both tabs are both kept, and each tab shows them', { tag: '@engines' }, async () => {
    for (const tab of [first, second]) {
      await tab.goto(`/pipeline/${PROJECT}/financials`);
      await expect(tab.getByLabel('Development estimate (D, $)')).toBeVisible();
    }

    await setCost(first, 'Development estimate (D, $)', '7777777');
    await expect.poll(async () => (await storedProject(first))?.financials.devCost).toBe(7_777_777);
    await expect(second.getByLabel('Development estimate (D, $)')).toHaveValue(/7,777,777/);
    await setCost(second, 'Testing estimate (V, $)', '333333');

    await expect.poll(async () => (await storedProject(second))?.financials).toMatchObject({ devCost: 7_777_777, validationCost: 333_333 });
    await expect(first.getByLabel('Testing estimate (V, $)')).toHaveValue(/333,333/);
  });

  test('settings saved in each tab are both kept', async () => {
    for (const tab of [first, second]) {
      await tab.goto('/settings');
      await expect(tab.getByLabel('Annual portfolio revenue ($)')).toBeVisible();
    }

    await first.getByLabel('Annual portfolio revenue ($)').fill('50000000');
    await first.getByRole('button', { name: 'Save' }).click();
    await expect(first.getByText('Settings saved')).toBeVisible();
    await expect(second.getByLabel('Annual portfolio revenue ($)')).toHaveValue('50,000,000');
    await second.getByLabel('Risk-free discount rate for new projects (%)').fill('8');
    await second.getByRole('button', { name: 'Save' }).click();
    await expect(second.getByText('Settings saved')).toBeVisible();

    const { settings } = await stored<{ settings: object }>(second, 'prismos-prism-portfolio');
    expect(settings).toMatchObject({ portfolioRevenue: 50_000_000, defaultDiscountRate: 0.08 });
  });

  test('a page whose saved data is cleared says so, writes nothing short, and can save its copy again', { tag: '@engines' }, async ({ context }) => {
    await second.goto(`/pipeline/${PROJECT}`);
    await second.getByRole('button', { name: 'Edit project' }).click();
    await second.getByLabel('Project Name').fill('Renamed before the clear');
    await second.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(second.getByText('Project updated')).toBeVisible();
    const projects = (await stored<unknown[]>(second, 'prismos-prism-projects')).length;

    // Not one of the app's pages: one still starting up would find storage empty and fill it again.
    await first.close();
    const other = await context.newPage();
    await other.goto('/robots.txt');
    await other.evaluate(() => localStorage.clear());

    const banner = second.getByRole('alert').filter({ hasText: 'saved data was cleared while this page was open' });
    await expect(banner).toBeVisible();
    expect(await stored(second, 'prismos-prism-projects')).toBeNull();

    // A tab that opens the app now stores the sample data; this page's copy stays, and wins when it is saved.
    await other.goto('/dashboard');
    await expect(other.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Save this page’s data again' }).click();
    await expect(banner).toBeHidden();
    await second.reload();
    const saved = await stored<{ name: string }[]>(second, 'prismos-prism-projects');
    expect(saved).toHaveLength(projects);
    expect(saved.map(({ name }) => name)).toContain('Renamed before the clear');
  });

  test('a team member added in each tab stays, and a field both changed is asked about', async () => {
    for (const tab of [first, second]) {
      await tab.goto(`/pipeline/${PROJECT}`);
      await tab.getByRole('button', { name: 'Edit project' }).click();
      await tab.getByRole('button', { name: 'Add Member' }).click();
    }
    const save = (tab: Page) => tab.getByRole('button', { name: 'Save', exact: true }).click();
    await first.getByLabel(/^Team member \d+ name$/).last().fill('From the first tab');
    await first.getByLabel('Sponsor').fill('First sponsor');
    await save(first);
    await expect(first.getByText('Project updated')).toBeVisible();
    await second.getByLabel(/^Team member \d+ name$/).last().fill('From the second tab');
    await second.getByLabel('Sponsor').fill('Second sponsor');
    await save(second);

    const alert = second.getByRole('alert').filter({ hasText: 'someone else changed the same fields' });
    await expect(alert).toContainText('First sponsor');
    await expect(second.getByLabel('Sponsor')).toHaveValue('Second sponsor');
    await save(second);
    await expect(second.getByText('Project updated')).toBeVisible();
    const project = (await stored<{ id: string; sponsor: string; teamMembers: { name: string }[] }[]>(second, 'prismos-prism-projects')).find(({ id }) => id === PROJECT);
    expect(project?.sponsor).toBe('Second sponsor');
    expect(project?.teamMembers.slice(-2).map(({ name }) => name)).toEqual(['From the first tab', 'From the second tab']);
  });
});

test('a backup of many fully documented projects imports again, and Clear All can be undone', { tag: '@engines' }, async ({ page, browserName }) => {
  // Safari's 5 MB hold half of Chrome's: a text with one character outside Latin-1 (the Δ of ΔE) takes two bytes for each.
  const many = browserName === 'webkit' ? 30 : 100;
  const errors: string[] = [];
  collectErrors(page, errors);
  const portfolio = largePortfolio(many);
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  const importFile = async (name: string, buffer: Buffer) => {
    await page.getByTestId('import-file-input').setInputFiles({ name, mimeType: 'application/json', buffer });
    const dialog = page.getByRole('alertdialog', { name: `Replace all data with ${name}?` });
    await expect(dialog.getByRole('row', { name: /^Projects/ })).toHaveText(new RegExp(`${many}$`));
    await dialog.getByRole('button', { name: 'Replace all data' }).click();
    await expect(page.getByText(new RegExp(`^Imported: ${many} projects`))).toBeVisible();
  };
  // Engines differ in the last bits of a power, so results worked out in another one match to 12 digits.
  const projects = async () =>
    JSON.parse(JSON.stringify(await stored(page, 'prismos-prism-projects'), (_, value) => (typeof value === 'number' ? Number(value.toPrecision(12)) : value)));
  const count = async () => (await stored<unknown[]>(page, 'prismos-prism-projects')).length;

  await importFile('large.json', Buffer.from(exportToJson(portfolio)));
  const download = page.waitForEvent('download');
  await page.getByTestId('export-json-btn').click();
  const backup = await readFile(await (await download).path());
  expect(backup.length).toBeGreaterThan(many * 30_000);

  await page.getByTestId('clear-all-btn').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, clear everything' }).click();
  await expect(page.getByText('All portfolio data cleared')).toBeVisible();
  expect(await count()).toBe(0);

  // The copy outlives a reload.
  await page.reload();
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await expect(page.getByText(new RegExp(`^${many} projects, replaced by Clear All Data on `))).toBeVisible();
  await page.getByRole('button', { name: 'Put Back' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Put it back' }).click();
  await expect(page.getByText(new RegExp(`^Previous data is back: ${many} projects`))).toBeVisible();
  const before = await projects();

  await importFile('backup.json', backup);
  expect(await projects()).toEqual(before);
  expect(errors).toEqual([]);
});
