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

test("a one-word section title never runs under its row's buttons (/scenarios Projects)", async ({ page }) => {
  await page.goto('/scenarios');
  const title = page.getByRole('heading', { level: 2, name: 'Projects' });
  await expect(title).toBeVisible();
  const text = await title.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().right;
  });
  const all = (await page.getByRole('button', { name: 'All', exact: true }).boundingBox())!;
  // Either the buttons sit past the title's text, or they wrapped onto the next line.
  const wrapped = all.y >= (await title.boundingBox())!.y + (await title.boundingBox())!.height - 1;
  expect(wrapped || all.x >= text).toBe(true);
});
