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
    await expect(row.getByRole('button', { name: /^(Record|Request)/ })).toHaveText(['Record decision']);
    // The words a newcomer meets here open their definition.
    await row.getByRole('button', { name: 'MRL', exact: true }).click();
    await expect(page.getByRole('tooltip')).toContainText('Manufacturing Readiness Level');

    await row.getByRole('link', { name: CHEM_PE }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-chem-recycled-pe$/);
    const main = page.getByRole('main');
    // The plan table and the summary card name the same ECV the same way.
    await expect(main.getByRole('row', { name: /^ECV counting money spent/ })).toContainText('-47%');
    await expect(main.getByRole('row', { name: /^ECV without money spent/ })).toContainText('$4.4M');
    await expect(main.getByRole('region', { name: 'Summary' })).toContainText('$4.4M');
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

  test('a stage over its estimate shows on the dashboard, the project page, the gate form and the sheet, in one list', async ({ page }) => {
    await page.goto('/pipeline/proj-chem-recycled-pe/financials');
    // The estimate is $2.4M.
    const spent = page.getByLabel('Development spent ($)');
    await spent.fill('2,500,000');
    await spent.press('Tab');
    await expect(page.getByText(/^Development spent \$100,000 more than its estimate/)).toBeVisible();

    const over = 'Development is over its estimate';
    await page.goto('/pipeline/proj-chem-recycled-pe');
    const panel = page.getByRole('main').getByRole('list', { name: 'Signals' });
    await expect(panel).toContainText(over);
    const reasons = await panel.getByRole('listitem').allTextContents();
    expect(reasons).toEqual(expect.arrayContaining(['Red flag', '1 condition overdue', 'Development 38.9% over plan', '2 failed trials, no pass since']));

    await page.getByRole('button', { name: 'New Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await expect(dialog.getByRole('list', { name: 'Signals' }).getByRole('listitem')).toHaveText(reasons);

    await page.goto('/pipeline/proj-chem-recycled-pe/one-pager');
    await expect(page.getByRole('region', { name: 'Signals' }).getByRole('listitem')).toHaveText(reasons);

    await page.goto('/dashboard');
    await expect(page.getByRole('list', { name: `Signals for ${CHEM_PE}` })).toContainText(over);
  });

  test('Enter twice on New Review opens it and answers nothing', async ({ page }) => {
    await page.goto('/pipeline/proj-chem-recycled-pe');
    await page.getByRole('button', { name: 'New Review' }).focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Gate 4 Review' });
    await expect(dialog.getByRole('heading', { name: 'Gate 4 Review' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('group', { name: 'Must meet' }).getByRole('radio', { checked: true })).toHaveCount(0);
  });
});
