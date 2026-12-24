import { test, expect } from '@playwright/test';

// U-21: one KPI card. Labels keep two lines, so the values in a row line up.
test('the four dashboard values share one top at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();

  const titles = ['Active Projects', 'Red Flags', 'On Hold', 'Pending Ideas'];
  const valueTops = () =>
    Promise.all(
      titles.map(async (title) => {
        const card = page.getByText(title, { exact: true }).locator('xpath=ancestor::div[contains(@class, "border-l-4")][1]');
        return (await card.locator('.tabular-nums').first().boundingBox())!.y;
      }),
    );
  // The cards rise in one after another; measure once they have settled.
  await expect.poll(async () => {
    const tops = await valueTops();
    return Math.max(...tops) - Math.min(...tops);
  }).toBeLessThanOrEqual(2);
});

test('no KPI label is cut off on a 1024px Portfolio page with the sidebar open', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/portfolio');
  await expect(page.getByText('Average Ps (PRISM estimate)', { exact: true })).toBeVisible();
  const clipped = await page.locator('main .border-l-4 p.uppercase').evaluateAll((labels) =>
    labels.filter((label) => label.scrollHeight > label.clientHeight + 1).map((label) => label.textContent),
  );
  expect(clipped).toEqual([]);
});

test('a nine-figure pipeline value fits its card at 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/portfolio');
  const tile = page.getByText('Total Pipeline Value', { exact: true }).locator('xpath=ancestor::div[contains(@class, "border-l-4")][1]');
  await expect(tile).toBeVisible();
  // The sample projects, each earning five times as much.
  await page.evaluate(() => {
    const projects = JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]') as { financials: { cashFlows: { amount: number }[] } }[];
    for (const { financials } of projects) for (const flow of financials.cashFlows) flow.amount *= 5;
    localStorage.setItem('prismos-prism-projects', JSON.stringify(projects));
  });
  await page.reload();
  const value = tile.locator('.tabular-nums').first();
  await expect(value).toHaveText(/^\$\d{3}\.\dM$/);
  const room = await tile.evaluate((card) => {
    const style = getComputedStyle(card.querySelector('[class*="p-6"]')!);
    return card.getBoundingClientRect().right - parseFloat(style.paddingRight) - card.querySelector('.tabular-nums')!.getBoundingClientRect().right;
  });
  expect(room).toBeGreaterThanOrEqual(0);
});

test('scenario values stay inside their cards at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/scenarios');
  await expect(page.getByText('Total ECV', { exact: true })).toBeVisible();
  const spill = await page.locator('main .border-l-4').evaluateAll((cards) =>
    cards.flatMap((card) => {
      const value = card.querySelector('.tabular-nums');
      return value && value.getBoundingClientRect().right > card.getBoundingClientRect().right ? [value.textContent] : [];
    }),
  );
  expect(spill).toEqual([]);
});


// DS-14: with reduced motion the cards show at once, at full opacity, with no rise.
test('KPI cards skip their rise when the user asks for less motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/dashboard');
  const card = page.getByText('Active Projects', { exact: true }).locator('xpath=ancestor::div[contains(@class, "border-l-4")][1]');
  await expect(card).toBeVisible();
  const style = await card.evaluate((node) => {
    const computed = getComputedStyle(node);
    return { duration: computed.animationDuration, opacity: computed.opacity };
  });
  expect(Number.parseFloat(style.duration)).toBeLessThan(0.01);
  expect(style.opacity).toBe('1');
  await context.close();
});
