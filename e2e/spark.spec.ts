import { test, expect } from '@playwright/test';

// S-11: an AI-adoption project is scored with SPARK on its scoring page, in place of PRISM.
const TOOL = '/pipeline/proj-ai-formulation';

test.describe('SPARK scorecard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test("the demo's AI Formulation Assistant shows SPARK, not PRISM, with its result and the one-pager line", async ({ page }) => {
    await page.goto(`${TOOL}/prism`);
    const nav = page.getByRole('navigation', { name: 'Project' });
    await expect(nav.getByRole('link', { name: 'SPARK' })).toHaveAttribute('aria-current', 'page');
    const spark = page.getByRole('region', { name: 'SPARK Scorecard' });
    await expect(spark.getByText('Gate 3', { exact: true })).toBeVisible();
    const results = spark.getByRole('region', { name: "Gatekeepers' result" });
    await expect(results.getByText('of 100').locator('xpath=preceding-sibling::span[1]')).toHaveText('69.8');
    await expect(results.getByText('65 or above')).toBeVisible();
    await expect(results.getByRole('listitem')).toHaveText(['Data availability and quality']);
    await expect(page.getByRole('button', { name: 'Generate AI Prompt' })).toHaveCount(0);
    await expect(page.getByText('Ps (PRISM estimate)')).toHaveCount(0);

    await page.goto(`${TOOL}/one-pager`);
    await expect(page.locator('dt', { hasText: 'SPARK (Gate 3)' }).locator('xpath=following-sibling::dd[1]')).toHaveText('69.8 of 100');
    await expect(page.locator('dt', { hasText: 'PRISM score' })).toHaveCount(0);
  });

  test('a gatekeeper scored on SPARK joins the one record, and the result survives a reload', async ({ page }) => {
    await page.goto(`${TOOL}/prism`);
    const spark = page.getByRole('region', { name: 'SPARK Scorecard' });
    await spark.getByLabel('Rater name').fill('E2E Gatekeeper');
    await spark.getByRole('button', { name: 'Add Rater' }).click();
    const toolbars = spark.getByRole('toolbar');
    await expect(toolbars).toHaveCount(7);
    for (let i = 0; i < 7; i++) await toolbars.nth(i).getByRole('button', { name: 'Score 5 of 10' }).click();

    // The fourth gatekeeper's fives bring the mean to (3 × 69.83 + 50) / 4 = 64.9: below 65.
    const results = spark.getByRole('region', { name: "Gatekeepers' result" });
    const total = results.getByText('of 100').locator('xpath=preceding-sibling::span[1]');
    await expect(total).toHaveText('64.9');
    await expect(results.getByText('Below 65')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('region', { name: "Gatekeepers' result" }).getByText('of 100').locator('xpath=preceding-sibling::span[1]')).toHaveText('64.9');
    const stored = await page.evaluate(() =>
      (JSON.parse(localStorage.getItem('prismos-scorecards') ?? '[]') as { projectId: string; kind: string; raters: unknown[] }[]).filter(
        (scorecard) => scorecard.projectId === 'proj-ai-formulation',
      ),
    );
    expect(stored.map((s) => [s.kind, s.raters.length])).toEqual([['spark-2025', 4]]);
  });
});
