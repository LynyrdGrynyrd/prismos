import { test, expect } from '@playwright/test';

// U-12: an empty portfolio says so and offers the next step; no tile or chart
// shows a number it has no input for.
test.describe('An empty portfolio', () => {
  test.beforeEach(async ({ page }) => {
    // Let the first-visit seed finish, then clear everything.
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Data Management' }).click();
    await page.getByTestId('clear-all-btn').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Yes, clear everything' }).click();
    await expect(page.getByText('All portfolio data cleared')).toBeVisible();
  });

  test('the dashboard says that nothing needs a decision', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'No project needs a gate review' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No gate reviews in the next 30 days' })).toBeVisible();
    await expect(page.getByText('No open risks.')).toBeVisible();
    await expect(page.getByText(/%/)).toHaveCount(0);
  });

  test('/portfolio shows no 50% and no kill rates, and the map draws no axes', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.getByRole('heading', { name: 'No Scored Projects to Map' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No Active Projects', exact: true })).toBeVisible();
    await expect(page.getByText('50%')).toHaveCount(0);
    await expect(page.getByText('0%', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Killed Before Development')).toHaveCount(0);
    await expect(page.getByText('Killed in Development or Later')).toHaveCount(0);
    // The bucket chart keeps its table of targets; no chart draws a plot.
    await expect(page.locator('main figure svg.recharts-surface')).toHaveCount(0);
    const map = page.getByRole('figure', { name: 'No Scored Projects to Map' });
    await expect(map.getByRole('button')).toHaveCount(0);
    await expect(map.getByRole('link', { name: 'Pipeline' })).toBeVisible();
  });

  test('/pipeline says so and offers the one Add Project button', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.getByText('No projects yet')).toBeVisible();
    await expect(page.getByText('No projects match your filters')).toHaveCount(0);
    const add = page.getByRole('button', { name: 'Add Project' });
    await expect(add).toHaveCount(1);
    await add.click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test('a filter that matches nothing offers Clear filters', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.locator('tbody tr').first()).toBeVisible();
  const rows = await page.locator('tbody tr').count();
  await page.getByPlaceholder('Search projects...').fill('no project has this name');
  await expect(page.getByText('No projects match your filters')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(rows);
  await expect(page.getByPlaceholder('Search projects...')).toHaveValue('');
});
