import { test, expect } from '@playwright/test';

const CHEM_PE = 'Chemically Recycled PE Film Grade';

test.describe('Gate monitor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before using its projects.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });

  test('a requested gate review shows on chemically recycled PE until the next decision clears it', async ({ page }) => {
    const card = page.getByRole('list', { name: 'Projects to review' });
    const row = card.getByRole('listitem').filter({ has: page.getByRole('link', { name: CHEM_PE }) });
    await expect(row).toContainText('ECV down 47% from plan');
    await expect(row).toContainText('Gate 4 date passed');
    // The dashboard records the decision; asking for a review is on the project page.
    await expect(row.getByRole('button')).toHaveText(['Record decision']);

    await row.getByRole('link', { name: CHEM_PE }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-chem-recycled-pe$/);
    const main = page.getByRole('main');
    await expect(main.getByRole('row', { name: /^ECV \$/ })).toContainText('-47%');
    await main.getByRole('button', { name: `Request gate review for ${CHEM_PE}` }).click();
    // In the Gate Monitor panel and beside Gate Reviews.
    await expect(main.getByText(/^Review requested/)).toHaveCount(2);

    await page.goto('/dashboard');
    await expect(row.getByRole('status')).toContainText('Review requested');
    await row.getByRole('button', { name: /^Record decision/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await dialog.getByRole('radio', { name: 'Hold' }).click();
    await dialog.getByLabel(/Rationale/).fill('Hold until the converter runs the plant trial.');
    await dialog.getByRole('button', { name: 'Record Review' }).click();
    await expect(page.getByText('Gate 4: Hold. Project on hold.')).toBeVisible();
    await expect(row.getByRole('status')).toHaveCount(0);

    await page.goto('/pipeline/proj-chem-recycled-pe');
    await expect(main.getByText(/Hold until the converter/)).toBeVisible();
    await expect(main.getByText(/^Review requested/)).toHaveCount(0);
    await expect(main.getByRole('button', { name: /^Request gate review/ })).toBeVisible();
  });
});
