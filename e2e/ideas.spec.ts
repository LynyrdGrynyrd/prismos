import { test, expect, type Page } from '@playwright/test';

const IDEA = 'Sorter-Detectable Black Colorant';

const ideaCard = (page: Page) =>
  page.getByRole('heading', { name: IDEA }).locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]');

test('deleting a promoted project leaves its idea promoted, without a link', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  // Let the first-visit seed finish before using its ideas.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();

  await page.goto('/ideas');
  await ideaCard(page).getByRole('button', { name: 'Start Review' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Promote to Project' }).click();
  await expect(page.getByText('Idea promoted to pipeline')).toBeVisible();

  await ideaCard(page).getByRole('link', { name: 'View Project' }).click();
  await page.getByRole('button', { name: 'Edit project' }).click();
  await page.getByRole('button', { name: 'Delete Project' }).click();
  const confirm = page.getByRole('alertdialog');
  await confirm.getByLabel(/to confirm/).fill(IDEA);
  await confirm.getByRole('button', { name: 'Delete Project' }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.getByText('Project deleted')).toHaveCount(1);

  await page.goto('/ideas');
  await expect(ideaCard(page).getByText('Promoted')).toBeVisible();
  await expect(ideaCard(page).getByRole('link', { name: 'View Project' })).toHaveCount(0);
  await page.reload();
  await expect(ideaCard(page).getByText('Promoted')).toBeVisible();
  await expect(ideaCard(page).getByRole('link', { name: 'View Project' })).toHaveCount(0);
});
