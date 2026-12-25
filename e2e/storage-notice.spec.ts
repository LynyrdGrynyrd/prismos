import path from 'node:path';
import { test, expect } from '@playwright/test';

test("over your own projects the dashboard warns where the browser deletes a site's data, and only there", { tag: '@engines' }, async ({ page, browserName }) => {
  const warning = page.getByText(/deletes a site’s data after 7 days/);
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await expect(warning).toHaveCount(0);

  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await page.getByTestId('import-csv-file-input').setInputFiles(path.resolve('public/prismos-import-template.csv'));
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.getByText('Imported from CSV: 2 projects')).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.locator('#tour-kpi-cards')).toBeVisible();
  if (browserName !== 'webkit') return expect(warning).toHaveCount(0);

  const downloading = page.waitForEvent('download');
  await page.getByRole('status').filter({ has: warning }).getByRole('button', { name: 'Export JSON' }).click();
  await downloading;
  await expect(warning).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#tour-kpi-cards')).toBeVisible();
  await expect(warning).toHaveCount(0);
});
