import { test, expect } from '@playwright/test';

// S-09: the Value-Based Scorecard on a project's PRISM page, kept in one stored record.
test.describe('Value-Based Scorecard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('a scorecard scored on a project is kept in one record and survives a reload', async ({ page }) => {
    await page.goto('/pipeline/proj-antimicrobial-mb/prism');
    const vbs = page.getByRole('region', { name: 'Value-Based Scorecard' });
    await vbs.getByLabel('Rater name').fill('E2E Gatekeeper');
    await vbs.getByRole('button', { name: 'Add Rater' }).click();
    const toolbars = vbs.getByRole('toolbar');
    await expect(toolbars).toHaveCount(10);
    for (let i = 0; i < 10; i++) await toolbars.nth(i).getByRole('button', { name: 'Score 7 of 10' }).click();

    // All sevens: 10 × ∛(7 × 7 × 6.993) = 69.98.
    const results = vbs.getByRole('region', { name: "Gatekeepers' result" });
    await expect(results.getByText('of 100').locator('xpath=preceding-sibling::span[1]')).toHaveText('70.0');
    await expect(results.getByText('65 or above')).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole('region', { name: "Gatekeepers' result" }).getByText('of 100').locator('xpath=preceding-sibling::span[1]'),
    ).toHaveText('70.0');
    const stored = await page.evaluate(() =>
      (JSON.parse(localStorage.getItem('prismos-scorecards') ?? '[]') as { projectId: string; raters: unknown[] }[]).filter(
        (scorecard) => scorecard.projectId === 'proj-antimicrobial-mb',
      ),
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]?.raters).toHaveLength(1);
  });

  test("the demo's HFFR PA6 scorecard shows its result, the NPV disagreement and the one-pager line", async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    const results = page.getByRole('region', { name: "Gatekeepers' result" });
    await expect(results.getByText('of 100').locator('xpath=preceding-sibling::span[1]')).toHaveText('69.0');
    await expect(results.getByRole('listitem')).toHaveText(['NPV at a risk-adjusted rate']);

    await page.goto('/pipeline/proj-hffr-pa6/one-pager');
    await expect(page.locator('dt', { hasText: 'VBS (Gate 4)' }).locator('xpath=following-sibling::dd[1]')).toHaveText('69.0 of 100');
  });
});
