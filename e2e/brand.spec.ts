import { test, expect, type Locator } from '@playwright/test';

// U-29: one brand mark, the favicon prism, in the landing header and the app sidebar.
async function markShapes(scope: Locator) {
  const mark = scope.getByTestId('brand-mark');
  await expect(mark).toBeVisible();
  await expect(mark).toHaveAttribute('aria-hidden', 'true');
  return mark.evaluate((svg) => [...svg.querySelectorAll('polygon, line')].map((el) => el.getAttribute('points') ?? el.getAttribute('x1')));
}

test('the landing page and the sidebar show the same mark, with the name in text', async ({ page }) => {
  await page.goto('/');
  const landing = await markShapes(page.getByRole('banner'));
  await expect(page.getByRole('banner').getByText('PrismOS', { exact: true })).toBeVisible();

  await page.goto('/dashboard');
  const sidebar = await markShapes(page.getByRole('complementary', { name: 'Sidebar' }));
  expect(sidebar).toEqual(landing);
  expect(landing).toHaveLength(4);
});

test('the brand link keeps its name when the sidebar collapses to icons', async ({ page }) => {
  await page.goto('/dashboard');
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  await expect(sidebar.getByText('PrismOS', { exact: true })).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Toggle Sidebar' }).click();
  await expect(sidebar.getByText('PrismOS', { exact: true })).toBeHidden();
  await expect(page.getByRole('link', { name: 'PrismOS' })).toBeVisible();
});
