import { test, expect } from '@playwright/test';

// U-21: one KPI card. Labels keep two lines, so the values in a row line up.
test('the five dashboard values share one top at 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();

  const titles = ['Active Projects', 'Total Pipeline Value', 'Average Ps (PRISM estimate)', 'High Risk (Ps < 40%)', 'Pending Ideas'];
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

test('no KPI label is cut off on a 1024px dashboard with the sidebar open', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto('/dashboard');
  await expect(page.getByText('Average Ps (PRISM estimate)', { exact: true })).toBeVisible();
  const clipped = await page.locator('main .border-l-4 p.uppercase').evaluateAll((labels) =>
    labels.filter((label) => label.scrollHeight > label.clientHeight + 1).map((label) => label.textContent),
  );
  expect(clipped).toEqual([]);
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
