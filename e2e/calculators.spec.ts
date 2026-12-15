import { test, expect } from '@playwright/test';

test('the sidebar opens the calculators, and each one works on its own page', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Calculators' }).click();

  await expect(page).toHaveURL(/\/calculators$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calculators');

  await page.getByRole('link', { name: 'ECV Gate-Specific' }).click();
  await expect(page).toHaveURL(/\/calculators\/ecv-gate-specific$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ECV Gate-Specific Calculator');
  await expect(page.getByRole('group', { name: 'Gate' })).toBeVisible();

  await page.getByRole('link', { name: 'How It Works' }).click();
  await expect(page).toHaveURL(/\/methodology\/ecv-gate-specific$/);
});

test('a framework with no calculator has no calculator page', async ({ request }) => {
  expect((await request.get('/calculators/strategic-buckets')).status()).toBe(404);
  expect((await request.get('/calculators/nope')).status()).toBe(404);
});

test("Cooper's probability tables have a calculator of their own", async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('link', { name: 'Success Probabilities' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Success Probabilities Calculator');

  const pc = page.getByRole('region', { name: 'Pc, Table 1' });
  // Report 32: published launched-product success rates sit above Table 1, each with its source.
  const launched = pc.getByRole('table', { name: 'Launched products that succeeded' });
  await expect(launched.getByRole('row', { name: /PDMA 2012, all industries/ })).toContainText('61%');
  await expect(launched.getByRole('row', { name: /PDMA 2012, chemicals/ })).toContainText('56%');
  await expect(launched.getByRole('row', { name: /PDMA 2012, other materials/ })).toContainText('Rutkowski (2022)');
  await pc.getByRole('radio', { name: 'Somewhat Superior' }).click();
  await pc.getByRole('radio', { name: 'Low Leverage, New & Unfamiliar Area' }).click();
  await expect(pc.getByText('16.8%')).toBeVisible();
});
