import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test, expect } from '@playwright/test';

/** RFC 4180 rows: quoted cells may hold commas, doubled quotes and line breaks. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      rows.at(-1)!.push(cell);
      cell = '';
    } else if (char === '\n') {
      rows.at(-1)!.push(cell);
      cell = '';
      rows.push([]);
    } else cell += char;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

test('the pipeline exports one tidy row per project, with the template’s columns, plain numbers and ISO dates', async ({ page }) => {
  await page.goto('/pipeline');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('prismos-pipeline.csv');

  const bytes = await readFile((await download.path())!);
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const [header, ...rows] = parseCsv(bytes.subarray(3).toString('utf8'));
  expect(rows).toHaveLength(11);
  expect(rows.every((row) => row.length === header!.length)).toBe(true);
  const project = (name: string) => Object.fromEntries(header!.map((column, i) => [column, rows.find((r) => r[0] === name)![i]]));

  const hffr = project('Halogen-Free Flame-Retardant PA6');
  expect(hffr['gate_number']).toBe('4');
  expect(hffr['ECV']).toMatch(/^\d+$/);
  expect(Number(hffr['ECV'])).toBeGreaterThan(8_000_000);
  expect(Number(hffr['validation_cost'])).toBeGreaterThan(0);
  expect(hffr['PRISM score']).toMatch(/^\d+(\.\d)?$/);
  expect(hffr['End markets']).toBe('transportation;electrical-electronics');
  expect(hffr['next_gate_date']).toBe('2027-03-10');
  expect(hffr['Created']).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(Number(hffr['Customers in qualification'])).toBeGreaterThan(0);

  const laser = project('Laser-Marking Additive for Dark Polymers');
  expect(laser['gate_number']).toBe('1');
  expect(laser['ECV']).toBe('');
});

test('the import template comes back out of the pipeline export with its stage, gate, TRL and ECV', async ({ page }) => {
  // Let the first-visit seed finish, or it could land on top of the import.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await page.getByTestId('import-csv-file-input').setInputFiles(path.resolve('public/prismos-import-template.csv'));
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.getByText('Imported from CSV: 2 projects')).toBeVisible();

  await page.goto('/pipeline');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const text = await readFile((await (await downloading).path())!, 'utf8');
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ''));
  expect(rows).toHaveLength(2);
  const project = (name: string) =>
    Object.fromEntries(header!.map((column, i) => [column, rows.find((r) => r[0] === name)![i]]));

  expect(project('Example Project Alpha')).toMatchObject({ stage: 'discovery', gate_number: '1', trl: '3', ECV: '' });
  const beta = project('Example Project Beta');
  expect(beta).toMatchObject({ stage: 'development', gate_number: '3', trl: '5', payoff_pv: '12000000', prob_development: '0.5' });
  // Gate 3: S × Ps − C × Pt − V × Pd − D, with S = payoff_pv as PV.
  expect(Number(beta['ECV'])).toBeCloseTo(-920_000, 0);
});

test('an exported file is imported again after an edit in a spreadsheet', { tag: '@engines' }, async ({ page }, testInfo) => {
  const importFile = async (file: string) => {
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Data Management' }).click();
    await page.getByTestId('import-csv-file-input').setInputFiles(file);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
    await expect(page.getByText('Imported from CSV: 2 projects')).toBeVisible();
    await page.goto('/pipeline');
  };
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await importFile(path.resolve('public/prismos-import-template.csv'));

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const text = await readFile((await (await downloading).path())!, 'utf8');
  const edited = testInfo.outputPath('edited.csv');
  await writeFile(edited, text.replace('Example Project Beta', 'Example Project Gamma'));

  await importFile(edited);
  await expect(page.getByRole('link', { name: 'Example Project Gamma' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Example Project Gamma/ })).toContainText('-$920K');
});
