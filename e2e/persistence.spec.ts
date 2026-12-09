import { test, expect, type Page } from '@playwright/test';

const PROJECT_NAME = 'E2E Persistence Check';

async function storedProjects(page: Page): Promise<{ name: string }[]> {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem('prismos-prism-projects') ?? '[]') as { name: string }[],
  );
}

test.describe('Persistence', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('an added project is saved once and survives a reload', async ({ page }) => {
    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill(PROJECT_NAME);
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('Checks that a new project is stored once.');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    await expect(page.getByText(PROJECT_NAME).first()).toBeVisible();
    const matches = (await storedProjects(page)).filter((p) => p.name === PROJECT_NAME);
    expect(matches).toHaveLength(1);
  });

  test('Start Fresh stays empty after a reload', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Start Fresh' }).click();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeHidden();
    expect(await storedProjects(page)).toEqual([]);
  });
});
