import { test, expect } from '@playwright/test';

// docs/specs/strategy.md, S-12: an AI-adoption project runs on RAPID, stays in the pipeline and
// is left out of the product charts, whose notes count it.
const NAME = 'E2E Formulation Copilot';

test('an AI-adoption project is created on RAPID, listed in the pipeline and left off the risk-return map', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add Project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: 'Track Type' }).click();
  await page.getByRole('option', { name: 'AI Adoption' }).click();
  await expect(dialog.getByRole('combobox', { name: 'Process Variant' })).toHaveText('RAPID');
  await expect(dialog.getByRole('combobox', { name: 'Process Variant' })).toBeDisabled();
  await expect(dialog.getByRole('combobox', { name: 'Innovation Type' })).toHaveCount(0);
  await dialog.getByRole('combobox', { name: 'Stage' }).click();
  await page.getByRole('option', { name: 'Acquisition and Testing (Stage 2)' }).click();
  await dialog.getByPlaceholder('Project name').fill(NAME);
  await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
  await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
  await dialog.getByPlaceholder('Project summary and objectives').fill('An AI tool for formulation screening.');
  await dialog.getByRole('button', { name: 'Add Project' }).click();
  await expect(dialog).toBeHidden();

  // The new project opens: RAPID's stage name and process, Gate 3 ahead and no ECV.
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeVisible();
  await expect(summary.getByText('Acquisition and Testing (Stage 2)')).toBeVisible();
  await expect(summary.getByText('AI Adoption track · RAPID process')).toBeVisible();
  await expect(summary.getByText('Gate 3', { exact: true })).toBeVisible();

  await page.reload();
  await expect(summary.getByText('Gate 3', { exact: true })).toBeVisible();
  await expect(summary.getByText('Not computed for AI-adoption projects')).toBeVisible();

  await page.goto('/pipeline');
  const row = page.getByRole('row').filter({ hasText: NAME });
  await expect(row.getByText('RAPID', { exact: true })).toBeVisible();

  await page.goto('/portfolio');
  const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
  await expect(map).toBeVisible();
  // The demo's AI Formulation Assistant and this one.
  await expect(map.getByText(/Excludes 2 AI-adoption projects\./)).toBeVisible();
  await map.getByRole('button', { name: 'Table' }).click();
  await expect(map.getByRole('columnheader', { name: 'Quadrant' })).toBeVisible();
  await expect(map.getByRole('cell', { name: NAME })).toHaveCount(0);
});
