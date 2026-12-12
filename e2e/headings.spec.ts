import { test, expect, type Page } from '@playwright/test';

// U-22: one page header. Every app page's h1 has the same size; /scenarios had a smaller one.
async function h1FontSize(page: Page, route: string) {
  await page.goto(route);
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toBeVisible();
  return h1.evaluate((el) => getComputedStyle(el).fontSize);
}

test('the /scenarios h1 matches the /pipeline h1, and sits at the same inset', async ({ page }) => {
  const pipeline = await h1FontSize(page, '/pipeline');
  const pipelineLeft = (await page.getByRole('heading', { level: 1 }).boundingBox())!.x;
  expect(await h1FontSize(page, '/scenarios')).toBe(pipeline);
  expect((await page.getByRole('heading', { level: 1 }).boundingBox())!.x).toBe(pipelineLeft);
});
