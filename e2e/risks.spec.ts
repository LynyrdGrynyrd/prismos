import { test, expect } from '@playwright/test';

test('a risk added on a project survives a reload and leads the portfolio heat map and top risks', async ({ page }) => {
  await page.goto('/pipeline/proj-bio-tpe');
  await expect(page.getByRole('heading', { name: 'Bio-Based Soft-Touch TPE' })).toBeVisible();

  await page.getByRole('button', { name: 'Add risk' }).click();
  const form = page.getByRole('form', { name: 'Add risk' });
  await form.getByLabel('Risk', { exact: true }).fill('E2E feedstock price spike');
  await form.getByRole('combobox', { name: 'Category' }).click();
  await page.getByRole('option', { name: 'Supply' }).click();
  await form.getByRole('group', { name: 'Likelihood' }).getByRole('button', { name: 'High' }).click();
  await form.getByRole('group', { name: 'Impact' }).getByRole('button', { name: 'High' }).click();
  await form.getByLabel('Owner').fill('Purchasing');
  await form.getByRole('button', { name: 'Add risk' }).click();
  await expect(form).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Add risk' })).toBeFocused();

  await page.reload();
  const item = page.getByRole('listitem').filter({ hasText: 'E2E feedstock price spike' });
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Supply · Likelihood High · Impact High · Owner Purchasing');

  await page.goto('/portfolio');
  await expect(page.getByRole('figure', { name: '2 of 4 Open Risks in the High Band' })).toBeVisible();
  await page.goto('/dashboard');
  const top = page.getByRole('list', { name: 'Top risks' });
  await expect(top.getByRole('listitem').first()).toContainText('E2E feedstock price spike');
  await top.getByRole('link', { name: 'Bio-Based Soft-Touch TPE' }).click();
  await expect(page).toHaveURL(/\/pipeline\/proj-bio-tpe$/);
});
