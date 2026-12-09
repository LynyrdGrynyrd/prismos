import { test, expect } from '@playwright/test';

// Charts follow AGENTS.md "Charts": a title that states the finding and a table
// with the same numbers. Recharts renders only in a browser, so check it here.
test.describe('Dashboard charts', () => {
  test('the portfolio map titles its finding and opens as a table', async ({ page }) => {
    await page.goto('/dashboard');
    const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
    await expect(map).toBeVisible();
    await expect(map.locator('svg text', { hasText: /^Bread & Butter$/ })).toHaveCount(1);

    await map.getByRole('button', { name: 'Table' }).click();
    await expect(map.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    await expect(map.getByRole('columnheader', { name: 'Quadrant' })).toBeVisible();
    await expect(map.getByRole('cell', { name: 'Pearl', exact: true }).first()).toBeVisible();
  });

  test('the stage funnel names its busiest stage', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('figure', { name: /^\d+ Active, Most in / })).toBeVisible();
  });
});

test.describe('Portfolio charts', () => {
  test('strategic buckets mark each target and name the widest gap', async ({ page }) => {
    await page.goto('/portfolio');
    const buckets = page.getByRole('figure', { name: /Points (Over|Under) Target$|Within 5 Points of Target$/ });
    await expect(buckets).toBeVisible();
    await expect(buckets.locator('svg text', { hasText: /^Target$/ })).toHaveCount(1);
    await expect(buckets.getByText('Actual is each bucket’s share of pipeline ECV.')).toBeVisible();
  });
});
