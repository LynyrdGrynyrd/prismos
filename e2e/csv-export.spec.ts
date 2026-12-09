import { readFile } from 'node:fs/promises';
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

test('the pipeline exports one tidy row per project, with raw numbers and ISO dates', async ({ page }) => {
  await page.goto('/pipeline');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('prismos-pipeline.csv');

  const [header, ...rows] = parseCsv(await readFile((await download.path())!, 'utf8'));
  expect(rows).toHaveLength(10);
  expect(rows.every((row) => row.length === header!.length)).toBe(true);
  const project = (id: string) => Object.fromEntries(header!.map((name, i) => [name, rows.find((r) => r[0] === id)![i]]));

  const hffr = project('proj-hffr-pa6');
  expect(hffr['gateNumber']).toBe('4');
  expect(hffr['ecv']).toMatch(/^\d+(\.\d+)?$/);
  expect(Number(hffr['ecv'])).toBeGreaterThan(8_000_000);
  expect(hffr['endMarkets']).toBe('transportation;electrical-electronics');
  expect(hffr['nextGateDate']).toBe('2027-03-10');
  expect(hffr['createdAt']).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(Number(hffr['qualificationCustomers'])).toBeGreaterThan(0);

  const laser = project('proj-laser-mark');
  expect(laser['gateNumber']).toBe('1');
  expect(laser['ecv']).toBe('');
});
