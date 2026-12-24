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
    await expect(page.getByRole('heading', { name: 'How Sure Are the Estimates?' })).toBeVisible();
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { sawLoading: boolean }).sawLoading)).toBe(false);
  });

  test('distribution config forms are visible', async ({ page }) => {
    await goToMonteCarlo(page);
    await expect(page.getByRole('heading', { name: 'How Sure Are the Estimates?' })).toBeVisible();
    await expect(page.getByText(/Pc.*Commercial Success/i)).toBeVisible();
    await expect(page.getByText(/Pd.*Development Success/i)).toBeVisible();
    await expect(page.getByText(/Pv.*Validation Success/i)).toBeVisible();
    await expect(page.getByRole('group', { name: 'S — Payoff' })).toBeVisible();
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

  test('histogram renders after run', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    // Wait for results card to appear, then check the histogram
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('img', { name: /^ECV Is (Positive|Negative) in / })).toBeVisible();
  });

  // Each line sits at its value on the axis, so P10, P50 and P90 read left to right.
  test('histogram draws the P10, P50 and P90 lines its legend names', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    await expect(page.getByText('P10 (downside)', { exact: true })).toBeVisible({ timeout: 20000 });
    const chart = page.getByRole('img', { name: /^ECV Is (Positive|Negative) in / });
    const box = await chart.boundingBox();
    const xs: number[] = [];
    for (const label of ['P10', 'P50', 'P90']) {
      const line = chart.getByText(label, { exact: true });
      await expect(line).toHaveCount(1);
      const at = await line.boundingBox();
      xs.push((at?.x ?? 0) + (at?.width ?? 0) / 2);
    }
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(box?.x ?? 0);
      expect(x).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0));
    }
  });

  // All of the runs can sit above $0 while the project itself has a 30% chance of a gain.
  test('a run says it varies the average, beside the share of runs above $0', async ({ page }) => {
    await goToMonteCarlo(page);
    await page.getByRole('button', { name: /run 10,000 simulations/i }).click();
    await expect(page.getByText('Runs above $0', { exact: true })).toBeVisible();
    await expect(page.getByText(/^This simulates the average \(ECV\), not the project: .* The project itself has a 30% chance of a gain\.$/)).toBeVisible();
  });
});
