import { test, expect } from '@playwright/test';

test('a new customer, its trial and readiness survive a reload', async ({ page }) => {
  await page.goto('/pipeline/proj-bio-tpe');
  await expect(page.getByRole('heading', { name: 'Bio-Based Soft-Touch TPE' })).toBeVisible();
  await expect(page.getByText('TRL 4 · MRL 3')).toBeVisible();
  await expect(page.getByText('Scale-up', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('Lab');

  await page.getByRole('button', { name: 'Add customer' }).click();
  await page.getByLabel('Customer', { exact: true }).fill('E2E Molder');
  await page.getByRole('button', { name: 'Add', exact: true }).click();

  const stages = page.getByRole('list', { name: 'E2E Molder qualification stage' });
  await expect(stages.locator('[aria-current="step"]')).toHaveText('Sample Request');
  await stages.getByRole('button', { name: 'Lab Trial' }).click();
  await expect(stages.locator('[aria-current="step"]')).toHaveText('Lab Trial');

  await page.getByRole('button', { name: 'Log trial for E2E Molder' }).click();
  const form = page.getByRole('form', { name: 'Log trial for E2E Molder' });
  await form.getByLabel('Date').fill('2026-11-02');
  await form.getByLabel('Grade').fill('BT-60A');
  await form.getByRole('button', { name: 'Pass' }).click();
  await form.getByRole('button', { name: 'Log trial' }).click();
  const trials = page.getByRole('table', { name: 'E2E Molder trials' });
  await expect(trials.getByRole('row').nth(1)).toContainText('Nov 2, 2026');

  await page.getByRole('button', { name: 'Edit project' }).click();
  await page.getByRole('combobox', { name: /^MRL/ }).click();
  await page.getByRole('option', { name: /^MRL 4/ }).click();
  await page.getByRole('combobox', { name: 'Scale-up stage' }).click();
  await page.getByRole('option', { name: 'Pilot' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('TRL 4 · MRL 4')).toBeVisible();

  await page.reload();
  await expect(page.getByText('TRL 4 · MRL 4')).toBeVisible();
  await expect(page.getByText('Scale-up', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('Pilot');
  await expect(stages.locator('[aria-current="step"]')).toHaveText('Lab Trial');
  const row = trials.getByRole('row').nth(1);
  await expect(row).toContainText('Nov 2, 2026');
  await expect(row).toContainText('BT-60A');
  await expect(row).toContainText('Pass');
});
