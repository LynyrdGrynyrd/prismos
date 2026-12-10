import { test, expect } from '@playwright/test';

/** The public case study (U-33): the flagship worked through at Gate 4, from the static sample data. */
test.describe('Case study', () => {
  test('the landing hero opens it: one h1, no console errors, and its links reach the project and the dashboard', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/');
    await page.getByRole('link', { name: 'Case Study' }).click();
    await expect(page).toHaveURL(/\/case-study$/);
    await expect(page).toHaveTitle('Case Study | PrismOS');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Case Study: Halogen-Free Flame-Retardant PA6');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByText('ECV (Gate 4)', { exact: true }).locator('xpath=following-sibling::dd[1]')).toHaveText('$8.1M');

    await page.getByRole('link', { name: 'Open the project' }).click();
    await expect(page).toHaveURL(/\/pipeline\/proj-hffr-pa6$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Halogen-Free Flame-Retardant PA6' })).toBeVisible();

    await page.goto('/case-study');
    await page.getByRole('link', { name: 'Open the dashboard' }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Portfolio Dashboard' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('prints light on 2 pages or fewer, without its links', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/case-study');
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Case study' })).toBeHidden();
    const ink = await page.locator('h1').evaluate((el) => getComputedStyle(el).color.match(/\d+/g)!.map(Number));
    expect(Math.max(...ink.slice(0, 3))).toBeLessThan(128);
    const pdf = await page.pdf({ format: 'Letter' });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? [];
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.length).toBeLessThanOrEqual(2);
  });
});
