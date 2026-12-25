import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

interface StoredProject {
  id: string;
  updatedAt: string;
  financials: { devCost: number; cashFlows: object[] };
}
const storedProjects = (page: Page): Promise<StoredProject[]> => page.evaluate(() => JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]'));
const versions = async (page: Page) => (await storedProjects(page)).map(({ id, updatedAt }) => [id, updatedAt]);
const fitsAcross = (locator: Locator) => locator.evaluate((node) => node.scrollWidth <= node.clientWidth);

async function openDataManagement(page: Page): Promise<void> {
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
}

test.use({ viewport: { width: 375, height: 720 } });

test('an exported file comes back unchanged, then with one edit and one new project, and Settings puts both back', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  // Let the first-visit seed finish, or it could land on top of the update.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await openDataManagement(page);
  const before = await versions(page);

  const downloading = page.waitForEvent('download');
  await page.getByTestId('export-csv-btn').click();
  const exported = await readFile((await (await downloading).path())!, 'utf8');
  const choose = (text: string) =>
    page.getByTestId('update-csv-file-input').setInputFiles({ name: 'projects.csv', mimeType: 'text/csv', buffer: Buffer.from(text) });
  const dialog = page.getByRole('alertdialog');

  await choose(exported);
  await expect(dialog.getByRole('heading', { name: 'projects.csv changes nothing' })).toBeVisible();
  await expect(dialog).toContainText('11 projects unchanged');
  await dialog.getByRole('button', { name: 'Close' }).click();
  expect(await versions(page)).toEqual(before);

  await choose(`${exported.replace(',1400000,', ',1500000,')}\nGamma,A new one,development`);
  await expect(dialog.getByRole('row', { name: 'development_cost $1,400,000 $1,500,000' })).toBeVisible();
  await expect(dialog.getByRole('rowheader', { name: 'New project: Gamma' })).toBeVisible();
  for (const box of [dialog, dialog.getByRole('region', { name: 'Project changes' })]) expect(await fitsAcross(box)).toBe(true);
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Add and update' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('projects.csv: 1 project updated, 1 added')).toBeVisible();

  const changed = (await storedProjects(page)).find(({ id }) => id === 'proj-hffr-pa6')!;
  expect(changed.financials.devCost).toBe(1_500_000);
  expect(changed.financials.cashFlows).toHaveLength(6);

  await openDataManagement(page);
  await expect(page.getByText(/^2 projects, changed by projects\.csv on /)).toBeVisible();
  await page.getByRole('button', { name: 'Put Back' }).click();
  await expect(dialog).toContainText('1 project to put back, 1 to remove');
  await dialog.getByRole('button', { name: 'Put it back' }).click();
  await expect(page.getByText('The projects are as before projects.csv')).toBeVisible();
  expect(await versions(page)).toEqual(before);
  expect(errors).toEqual([]);
});
