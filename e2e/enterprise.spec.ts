import { test, expect } from '@playwright/test';
import { collectErrors } from './page-errors';

test('/enterprise redirects to /settings and Settings Data exports the Excel workbook', async ({ page }) => {
  const errors: string[] = [];
  collectErrors(page, errors);
  await page.goto('/enterprise');
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('tab', { name: 'Data Management' }).click();
  const download = page.waitForEvent('download', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Download portfolio workbook' }).click();
  expect((await download).suggestedFilename()).toBe('pippin-portfolio.xlsx');
  expect(await (await download).failure()).toBeNull();
  expect(errors).toEqual([]);
});

test('a planner finds and resolves a staffing clash on /capacity and the assignment survives reload', async ({ page }) => {
  const errors: string[] = [];
  collectErrors(page, errors);
  await page.goto('/capacity');
  await expect(page.getByRole('heading', { name: 'Staffing clashes' })).toBeVisible();
  await expect(page.getByText(/8 h short/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Edit assignment for Kenji Watanabe on Laser-Marking Additive for Dark Polymers' }).click();
  await page.getByLabel('Hours per week').fill('8');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  await expect(page.getByText('No staffing clashes')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No staffing clashes')).toBeVisible();
  expect(errors).toEqual([]);
});
