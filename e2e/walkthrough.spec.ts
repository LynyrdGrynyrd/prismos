import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

/** Follows docs/showcase/walkthrough.md beat by beat (U-34), by the names the script puts in bold. */
const SCRIPT = readFileSync('docs/showcase/walkthrough.md', 'utf8');
const FLAGSHIP = 'Halogen-Free Flame-Retardant PA6';

/** A name the presenter is told to find: it must be bold in the script too, so the two cannot drift apart. */
function named(name: string): string {
  expect(SCRIPT, `walkthrough.md has **${name}**`).toContain(`**${name}**`);
  return name;
}

test.describe('Two-minute walkthrough', () => {
  test('every line to say is 25 words or fewer', () => {
    const rows = SCRIPT.split('\n').filter((line) => /^\| \d:\d\d \|/.test(line));
    expect(rows).toHaveLength(9);
    for (const row of rows) {
      const say = row.split('|').at(-2)?.trim() ?? '';
      expect(say.split(/\s+/).length, say).toBeLessThanOrEqual(25);
    }
  });

  test('the beats run in order on the sample data', async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      window.print = () => document.body.setAttribute('data-printed', 'true');
    });
    const sidebar = page.getByRole('navigation', { name: 'Main navigation' });
    const project = page.getByRole('navigation', { name: 'Project' });

    // 0:00 Landing page
    await page.goto('/');
    await page.getByRole('link', { name: named('Case Study') }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Case Study: ${FLAGSHIP}`);

    // 0:15 Dashboard
    await page.getByRole('link', { name: named('Open the dashboard') }).click();
    await expect(page.getByRole('heading', { level: 1, name: named('Dashboard') })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: named('4 projects need a gate review') })).toBeVisible();
    await expect(page.getByRole('button', { name: named('Record decision') }).first()).toBeVisible();

    // 0:30 Pipeline: sort by PI, highest first, with the keyboard; the flagship is the third row
    await sidebar.getByRole('link', { name: named('Pipeline') }).click();
    await page.getByRole('button', { name: named('PI'), exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('columnheader', { name: 'PI' })).toHaveAttribute('aria-sort', 'descending');
    await expect(page.locator('tbody tr').nth(2)).toContainText(named(FLAGSHIP));
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await expect(page.locator('tbody tr').nth(2)).toBeFocused();
    await page.keyboard.press('Enter');

    // 0:45 Project overview
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6$/);
    await expect(page.getByRole('heading', { level: 2, name: named('Customer Qualification') })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: named('Gate Reviews') })).toBeVisible();

    // 1:00 PRISM
    await project.getByRole('link', { name: named('PRISM') }).click();
    await page.getByRole('tab', { name: named('Group') }).click();
    const team = page.getByRole('region', { name: named('Team Score') });
    await expect(team.getByText(named('74.4'), { exact: true })).toBeVisible();
    await expect(team.getByText(named('Ps (PRISM estimate)'), { exact: true })).toBeVisible();
    await expect(team.getByText(named('69%'), { exact: true })).toBeVisible();
    await expect(team.getByText(/^Ps approximation from examples Cooper published/)).toBeVisible();

    // 1:15 Financials
    await project.getByRole('link', { name: named('Financials') }).click();
    await expect(page.getByText(named('$8.3M on average. 56% chance of a gain.'))).toBeVisible();
    await expect(page.getByRole('heading', { name: named('What Can Happen') })).toBeVisible();
    await page.getByRole('tab', { name: named('Monte Carlo') }).click();
    await page.getByRole('button', { name: named('Run 10,000 Simulations') }).click();
    await expect(page.getByRole('heading', { name: named('ECV Distribution') })).toBeVisible();

    // 1:30 One-pager
    await project.getByRole('link', { name: named('One-pager') }).click();
    await page.getByRole('button', { name: named('Print') }).click();
    await expect(page.locator('body')).toHaveAttribute('data-printed', 'true');

    // 1:40 Portfolio review pack
    await sidebar.getByRole('link', { name: named('Portfolio'), exact: true }).click();
    await expect(page.getByText(named('$23.4M'), { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: named('Portfolio Map') })).toBeVisible();
    await sidebar.getByRole('link', { name: named('Portfolio Review') }).click();
    await expect(page.getByRole('heading', { level: 1, name: named('Portfolio Review') })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: named('Ranked by Productivity Index') })).toBeVisible();

    // 1:55 Back to the case study
    await sidebar.getByRole('link', { name: named('Dashboard') }).click();
    await page.getByRole('status').getByRole('link', { name: named('Case Study') }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Case Study: ${FLAGSHIP}`);

    expect(errors).toEqual([]);
  });
});
