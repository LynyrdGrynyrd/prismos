import { test, expect } from '@playwright/test';

test('the sidebar opens the calculators, and each one works on its own page', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Methodology' }).click();
  await page.getByRole('link', { name: /Calculators/ }).first().click();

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

// Report 32: Cooper's 1992 screening equation, Ceram's factor percentiles (1992, Fig. 3) give
// his printed score (2.53) and probability (83%) within rounding.
test('the Success Screen turns nine factor percentiles into a score and a probability', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('link', { name: 'Success Screen' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Success Screen (Cooper 1992) Calculator');

  const inputs = page.getByRole('group', { name: 'Percentile among new-product projects' }).getByRole('spinbutton');
  await expect(inputs).toHaveCount(9);
  for (const [i, percentile] of [79, 46, 69, 43, 40, 53, 91, 93, 26].entries()) await inputs.nth(i).fill(String(percentile));

  const result = page.getByRole('group', { name: 'Result' });
  await expect(result).toContainText('2.55');
  await expect(result).toContainText('82%');
  await expect(result).toContainText('never checked against outcomes');

  await page.getByRole('link', { name: 'How It Works' }).click();
  await expect(page).toHaveURL(/\/methodology\/success-screen$/);
});
