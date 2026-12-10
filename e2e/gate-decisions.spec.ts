import { test, expect } from '@playwright/test';

const HFFR = 'Halogen-Free Flame-Retardant PA6';

test.describe('Gate decisions', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before using its projects.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });

  test('a Kill at Gate 5 kills HFFR, in its page and the pipeline, after a reload', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Kill' }).click();
    await dialog.getByLabel(/Rationale/).fill('Glow-wire retest failed; the customer moved to a PBT grade.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Kill. Project killed.')).toBeVisible();

    const main = page.getByRole('main');
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'New Review' })).toHaveCount(0);

    await page.reload();
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    await expect(main.getByText(/Glow-wire retest failed/)).toBeVisible();

    await page.goto('/pipeline');
    const row = page.getByRole('row').filter({ hasText: HFFR });
    await expect(row.getByText('Killed', { exact: true })).toBeVisible();
  });

  test('a Recycle sends HFFR back to development and stays in its review history', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6');
    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 5 Review' });
    await dialog.getByRole('radio', { name: 'Recycle' }).click();
    await dialog.getByRole('combobox', { name: 'Return to stage' }).click();
    await page.getByRole('option', { name: 'Development' }).click();
    await dialog.getByLabel(/Rationale/).fill('Plant trial showed weld-line cracking; rework the formulation.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 5: Recycle. Back to Development.')).toBeVisible();

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Development', { exact: true }).first()).toBeVisible();
    await expect(main.getByText(/weld-line cracking/)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'New Review' })).toBeEnabled();
  });
});
