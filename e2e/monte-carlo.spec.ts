import { test, expect } from '@playwright/test';

import { loadCooperCaseStudies } from './demo-data';

const PROJECT_ID = 'proj-robo-picker';
const FINANCIALS_URL = `/pipeline/${PROJECT_ID}/financials`;

async function goToMonteCarlo(page: import('@playwright/test').Page) {
  await loadCooperCaseStudies(page);
  await page.goto(FINANCIALS_URL);
  await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
  await page.getByRole('tab', { name: /monte carlo/i }).click();
}

test.describe('Monte Carlo tab', () => {
  // U-32: the tab is imported statically, so no loading skeleton ever shows.
  test('the tab opens with no loading state', async ({ page }) => {
    await loadCooperCaseStudies(page);
    await page.goto(FINANCIALS_URL);
    await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
    await page.evaluate(() => {
      const w = window as unknown as { sawLoading: boolean };
      w.sawLoading = false;
      new MutationObserver(() => {
        if (document.body.textContent?.includes('Loading Monte Carlo')) w.sawLoading = true;
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await page.getByRole('tab', { name: /monte carlo/i }).click();
    await expect(page.getByText('Probability Distributions')).toBeVisible();
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { sawLoading: boolean }).sawLoading)).toBe(false);
    await expect(page.getByText('Running...')).toHaveCount(0);
  });

  test('distribution config forms are visible', async ({ page }) => {
    await goToMonteCarlo(page);
    await expect(page.getByText('Probability Distributions')).toBeVisible();
    await expect(page.getByText(/Pc.*Commercial Success/i)).toBeVisible();
    await expect(page.getByText(/Pd.*Development Success/i)).toBeVisible();
    await expect(page.getByText(/Pv.*Validation Success/i)).toBeVisible();
  });

  test('Run button is present and not in loading state initially', async ({ page }) => {
    await goToMonteCarlo(page);
    const runBtn = page.getByRole('button', { name: /run 10,000 simulations/i });
    await expect(runBtn).toBeVisible();
    await expect(runBtn).toBeEnabled();
  });

  test('clicking Run shows P10/P50/P90 result cards', async ({ page }) => {
    await goToMonteCarlo(page);
    const runBtn = page.getByRole('button', { name: /run 10,000 simulations/i });
    await runBtn.click();

    // Wait for simulation to complete — use exact match to avoid sr-only duplicates
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText('P90 (upside)', { exact: true })).toBeVisible();
    await expect(page.getByText('Mean ECV', { exact: true })).toBeVisible();
  });

  test('histogram SVG renders after run', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    // Wait for results card to appear, then check histogram SVG
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(page.locator('svg.recharts-surface').first()).toBeVisible();
  });

  // The x axis must be numeric: on a category axis Recharts drops any reference
  // line whose value is not exactly a bin start, so the legend named lines the
  // chart never drew.
  test('histogram draws the P10, P50 and P90 lines its legend names', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible({ timeout: 20000 });
    // Recharts 3 draws reference-line labels in a separate layer, so count the
    // lines and find each label in the chart. ECV here is all positive, so the
    // zero line falls outside the axis and is not drawn.
    const chart = page.locator('svg.recharts-surface').first();
    await expect(chart.locator('.recharts-reference-line')).toHaveCount(3);
    for (const label of ['P10', 'P50', 'P90']) {
      await expect(chart.locator('text', { hasText: new RegExp(`^${label}$`) })).toHaveCount(1);
    }
  });

  test('P(ECV > 0) stat card appears after run', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    // The text contains HTML entity ">" rendered as plain >
    await expect(page.getByText(/P\(ECV/)).toBeVisible({ timeout: 20000 });
  });
});
