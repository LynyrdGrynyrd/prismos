import { test, expect } from '@playwright/test';

import { isAuthEnabled } from '../platform/runtime/auth-flag';

// docs/specs/platform.md, X-04: in DB mode a project keeps every field through a save and a reload.
// Runs in CI's db-e2e job, against a DB-mode build on an empty database: its first sign-up is the owner.
test.describe('DB mode', () => {
  test.skip(!isAuthEnabled(), 'needs a DB-mode build with NEXT_PUBLIC_AUTH_ENABLED=true');

  test('a project keeps its sponsor, lead, end market and discontinue after a reload', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Name').fill('E2E Owner');
    await page.getByLabel('Email').fill('owner@example.test');
    await page.getByLabel('Password').fill('db-mode-e2e-password-9');
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page, 'needs an empty database: sign-up closes after its first account').not.toHaveURL(/sign-up/);

    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder('Project name').fill('E2E Low-Haze Film');
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('A recycled-content grade at virgin clarity.');
    const created = page.waitForResponse((response) => response.url().endsWith('/api/dal/projects') && response.request().method() === 'POST');
    await dialog.getByRole('button', { name: 'Add Project' }).click();
    expect((await created).status()).toBe(201);
    await expect(page.getByRole('heading', { level: 1, name: 'E2E Low-Haze Film' })).toBeVisible();

    await page.getByRole('button', { name: 'Edit project' }).click();
    await page.getByRole('group', { name: 'End markets' }).getByRole('button', { name: 'Packaging' }).click();
    await page.getByRole('button', { name: 'Discontinue' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discontinue' }).click();
    const saved = page.waitForResponse((response) => response.url().includes('/api/dal/projects/') && response.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Save' }).click();
    expect((await saved).ok()).toBe(true);

    await page.reload();
    const main = page.getByRole('main');
    await expect(main.getByText('Killed', { exact: true }).first()).toBeVisible();
    await expect(main.getByText('Sponsor:', { exact: true }).locator('..')).toHaveText('Sponsor: E2E Sponsor');
    await expect(main.getByText('Lead:', { exact: true }).locator('..')).toHaveText('Lead: E2E Lead');
    await expect(main.getByText('Packaging', { exact: true })).toBeVisible();
  });
});
