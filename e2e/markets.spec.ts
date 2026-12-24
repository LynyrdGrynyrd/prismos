import { test, expect } from '@playwright/test';

test('tagging a project and linking a key result moves the end-market and OKR figures on the portfolio page', async ({ page }) => {
  await page.goto('/portfolio');
  await expect(page.getByRole('figure', { name: 'Packaging Leads With $7.8M of $23.4M ECV' })).toBeVisible();
  await expect(page.getByRole('figure', { name: '“Qualify faster” Has No Project Behind It' })).toBeVisible();

  await page.goto('/pipeline/proj-antimicrobial-mb');
  await page.getByRole('button', { name: 'Edit project' }).click();
  const markets = page.getByRole('group', { name: 'End markets' });
  await markets.getByRole('button', { name: 'Packaging' }).click();
  await expect(markets.getByRole('button', { name: 'Packaging' })).toHaveAttribute('aria-pressed', 'true');
  // Link a key result (S-07): select its objective, then the result in the row under it.
  await page.getByRole('group', { name: 'OKRs' }).getByRole('button', { name: 'Qualify faster' }).click();
  await page.getByRole('group', { name: 'Qualify faster: key results' }).getByRole('button', { name: 'Lab-trial pass rate' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Packaging · Healthcare')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Packaging · Healthcare')).toBeVisible();
  await expect(
    page.getByText('Build a healthcare materials line (Grades specified by device makers) · Qualify faster (Lab-trial pass rate)'),
  ).toBeVisible();

  await page.goto('/portfolio');
  const endMarkets = page.getByRole('figure', { name: 'Packaging Leads With $9.3M of $23.4M ECV' });
  await expect(endMarkets).toBeVisible();
  await endMarkets.getByRole('button', { name: 'Table' }).click();
  const packaging = endMarkets.getByRole('row', { name: /^Packaging/ });
  await expect(packaging).toContainText('3');
  await expect(page.getByRole('figure', { name: 'Every Objective Has a Project Behind It' })).toBeVisible();
});

test('at 375px the end-market chart keeps even ticks and every market name, and no value covers one', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/portfolio');
  const chart = page.getByRole('figure', { name: /^Packaging Leads/ });
  // The axis runs from -$2.5M to $10M. On a phone every other tick stays, evenly spaced from $0.
  await expect(chart.locator('.recharts-xAxis-tick-labels text')).toHaveText(['$0', '$5M', '$10M']);
  // Every market keeps its name beside its bar.
  await expect(chart.locator('.recharts-yAxis-tick-labels > *')).toHaveCount(await chart.locator('.recharts-bar text').count());

  const overlaps = await chart.evaluate((figure) => {
    const names = [...figure.querySelectorAll('.recharts-yAxis-tick-labels text')].map((t) => t.getBoundingClientRect());
    return [...figure.querySelectorAll('.recharts-bar text')]
      .filter((value) => {
        const v = value.getBoundingClientRect();
        return names.some((n) => v.left < n.right && n.left < v.right && v.top < n.bottom && n.top < v.bottom);
      })
      .map((value) => value.textContent);
  });
  expect(overlaps).toEqual([]);
});
