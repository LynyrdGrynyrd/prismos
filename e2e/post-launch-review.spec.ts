import { test, expect } from '@playwright/test';

import { loadCooperCaseStudies } from './demo-data';

// CleanBurn is the canonical post-launch project in the Cooper demo set.

const PROJECT_ID = 'proj-cleanburn';

async function seedAndGoto(page: import('@playwright/test').Page, url: string) {
  await loadCooperCaseStudies(page);
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

test.describe('Post-launch review — CleanBurn project', () => {
  test('CleanBurn detail page renders without page errors', async ({ page }) => {
    // Guards the old "Maximum update depth exceeded" crash in GateReviewHistory.
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await seedAndGoto(page, `/pipeline/${PROJECT_ID}`);

    await expect(page.getByRole('heading', { name: 'CleanBurn Combustion Catalyst' })).toBeVisible({ timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test('CleanBurn financials page loads (post-launch project)', async ({ page }) => {
    await seedAndGoto(page, `/pipeline/${PROJECT_ID}/financials`);
    await expect(page.getByRole('heading', { name: 'CleanBurn Combustion Catalyst' })).toBeVisible({ timeout: 10000 });
  });

  test('pipeline list shows CleanBurn with post-launch stage', async ({ page }) => {
    await seedAndGoto(page, '/pipeline');
    await expect(page.getByText('CleanBurn Combustion Catalyst')).toBeVisible({ timeout: 10000 });
    // Post-launch stage badge should be present somewhere near the project
    await expect(page.getByText(/post.launch/i).first()).toBeVisible({ timeout: 10000 });
  });

  test('CleanBurn financials tab renders Fuzzy Pay-Off data (saved pre-launch values)', async ({ page }) => {
    await seedAndGoto(page, `/pipeline/${PROJECT_ID}/financials`);
    await page.waitForSelector('[role="tablist"]', { timeout: 15000 });
    await page.getByRole('tab', { name: /fuzzy pay-off/i }).click();

    // CleanBurn demo data has npvPessimistic: 8000000 pre-saved
    await expect(page.locator('#fpom-pess-tab')).toBeVisible();
    // Saved badge should be present since fuzzyPayoff is pre-populated in demo data
    await expect(page.getByText(/Saved \d/)).toBeVisible({ timeout: 8000 });
  });

  test('a due post-launch review can be completed from the project page', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await seedAndGoto(page, `/pipeline/${PROJECT_ID}`);
    // The demo has CleanBurn completed; reopen it so its Final review is due.
    await page.evaluate(() => {
      const key = 'prismos-prism-projects';
      const projects = JSON.parse(localStorage.getItem(key) ?? '[]') as Array<Record<string, unknown>>;
      localStorage.setItem(
        key,
        JSON.stringify(
          projects.map((p) =>
            p['id'] === 'proj-cleanburn' ? { ...p, status: 'active', postLaunchReviewComplete: false } : p,
          ),
        ),
      );
    });
    await page.reload();
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Post-launch review due.')).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Complete Post-Launch Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Post-Launch Review' });
    await expect(dialog).toBeVisible();

    // A review without a reviewer is rejected and nothing is saved.
    await dialog.getByLabel(/reviewer name/i).fill('');
    await dialog.getByRole('button', { name: 'Submit Review' }).click();
    await expect(dialog.getByText('Reviewer name is required')).toBeVisible();

    await dialog.locator('#projectedRevenue12m').fill('1000000');
    await dialog.locator('#actualRevenue12m').fill('1200000');
    await dialog.getByLabel(/reviewer name/i).fill('E2E Reviewer');
    await dialog.getByRole('radio', { name: 'Initial' }).click();
    await dialog.getByRole('radiogroup', { name: 'Met financial objectives' }).getByRole('radio', { name: 'Yes' }).click();
    await dialog.getByRole('button', { name: 'Submit Review' }).click();

    // An Initial review leaves the Final one due.
    await expect(dialog).toBeHidden();
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'CleanBurn Combustion Catalyst' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Post-launch review due.')).toBeVisible();

    await page.goto('/portfolio');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Value Realization' })).toBeVisible({ timeout: 10000 });
    const row = page.getByRole('row', { name: /CleanBurn Combustion Catalyst/ });
    await expect(row).toContainText('+20.0%');
    await expect(row).toContainText('Objectives Met');
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Post-launch review — PCR color, a lite project at launch', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    // Let the first-visit seed finish before using its projects.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  });

  test('a Final review completes it, and its launch date moves the median TTM', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    // The value follows the KPI card's label row (U-21).
    const medianTtm = page.locator('p', { hasText: /^Median TTM/ }).locator('xpath=../following-sibling::p[1]');
    // Report 32: the Pc reference table counts launched products by their Final review.
    const portfolioRow = page.getByRole('table', { name: 'Launched products that succeeded' }).getByRole('row', { name: /This portfolio/ });

    await page.goto('/calculators/success-probabilities');
    await expect(portfolioRow).toContainText('—');

    await page.goto('/portfolio');
    await expect(medianTtm).toHaveText(/^\d+d$/);
    const before = await medianTtm.textContent();

    await page.goto('/pipeline/proj-pcr-color-concentrate');
    await page.getByRole('button', { name: /edit project/i }).click();
    await page.getByRole('combobox', { name: 'Stage', exact: true }).click();
    await page.getByRole('option', { name: 'Post-Launch' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    await page.getByRole('button', { name: 'Complete Post-Launch Review' }).click();
    const dialog = page.getByRole('dialog', { name: 'Post-Launch Review' });
    await dialog.getByRole('radio', { name: 'Final' }).click();
    await dialog.getByRole('radiogroup', { name: 'Met financial objectives' }).getByRole('radio', { name: 'Yes' }).click();
    await dialog.locator('#actualLaunchDate').fill('2026-10-01');
    await dialog.getByLabel(/reviewer name/i).fill('E2E Reviewer');
    await dialog.getByRole('button', { name: 'Submit Review' }).click();
    await expect(page.getByText('Post-launch review submitted. Project complete.')).toBeVisible();

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Completed', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Post-launch review due.')).toBeHidden();

    await page.goto('/portfolio');
    await expect(medianTtm).toHaveText(/^\d+d$/);
    await expect(medianTtm).not.toHaveText(before ?? '');

    await page.goto('/calculators/success-probabilities');
    await expect(portfolioRow).toContainText('1 of 1');
    expect(pageErrors).toEqual([]);
  });
});
