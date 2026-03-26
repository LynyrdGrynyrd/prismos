import { test, expect } from '@playwright/test';

const PROJECT_ID = 'proj-robo-picker';
const FINANCIALS_URL = `/pipeline/${PROJECT_ID}/financials`;

async function goToMonteCarlo(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.goto(FINANCIALS_URL);
  await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
  await page.getByRole('tab', { name: /monte carlo/i }).click();
}

test.describe('Monte Carlo tab', () => {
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

  test('P(ECV > 0) stat card appears after run', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    // The text contains HTML entity ">" rendered as plain >
    await expect(page.getByText(/P\(ECV/)).toBeVisible({ timeout: 20000 });
  });
});
