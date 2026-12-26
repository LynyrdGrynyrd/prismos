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

test('the reasons of a premortem join the register once each is rated', async ({ page }) => {
  await page.goto('/pipeline/proj-bio-tpe');
  await page.getByRole('button', { name: 'Premortem' }).click();
  const dialog = page.getByRole('dialog', { name: 'Premortem' });
  await dialog.getByLabel(/^The project has failed/).fill('E2E converters never paid the premium\n\nE2E the champion left');
  await dialog.getByRole('button', { name: 'Next' }).click();
  await dialog.getByRole('button', { name: 'Remove E2E the champion left' }).click();
  for (const rating of ['Likelihood', 'Impact']) {
    await dialog.getByRole('group', { name: `${rating} of E2E converters never paid the premium` }).getByRole('button', { name: 'High' }).click();
  }
  await dialog.getByRole('button', { name: 'Add 1 risk' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Premortem' })).toBeFocused();

  await page.reload();
  await expect(page.getByRole('list', { name: 'Risks' }).getByRole('listitem').first()).toContainText('E2E converters never paid the premium');
  await expect(page.getByText('E2E the champion left')).toHaveCount(0);
});

test('an assumption is settled at its gate, and its answer survives a reload', async ({ page }) => {
  await page.goto('/pipeline/proj-bio-tpe');
  await page.getByRole('button', { name: 'Add assumption' }).click();
  const form = page.getByRole('form', { name: 'Add assumption' });
  await form.getByLabel('Must be true').fill('E2E converters pay the premium');
  await form.getByLabel('Test', { exact: true }).fill('Price interviews');
  // In the business case, so Gate 3 is the next one.
  await expect(form.getByRole('combobox', { name: 'Tested by' })).toHaveText('Gate 3');
  await form.getByRole('button', { name: 'Add assumption' }).click();
  await expect(form).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('list', { name: 'Untested assumptions' }).getByRole('listitem')).toContainText('E2E converters pay the premium');
  await expect(page.getByRole('list', { name: 'Signals' })).toContainText('1 assumption due by this gate untested');

  await page.getByRole('button', { name: 'New Review' }).click();
  const review = page.getByRole('dialog', { name: 'Gate 3 Review' });
  const due = review.getByRole('region', { name: '1 assumption due by Gate 3, untested' });
  await due.getByRole('button', { name: 'Proved wrong: E2E converters pay the premium' }).click();
  await expect(review.getByRole('region', { name: 'Assumptions due by Gate 3' })).toContainText('Proved wrong');
  await page.keyboard.press('Escape');
  await expect(review).toHaveCount(0);

  // Kept though the review was not recorded, and a reason to hold one.
  await page.reload();
  await page.getByText('1 settled, 1 proved wrong').click();
  await expect(page.getByRole('list', { name: 'Settled assumptions' }).getByRole('listitem')).toContainText('E2E converters pay the premium');
  await expect(page.getByRole('list', { name: 'Signals' })).toContainText('1 assumption proved wrong');
});
