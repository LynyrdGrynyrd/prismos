import { test, expect } from '@playwright/test';

import { isAuthEnabled } from '../platform/runtime/auth-flag';

test.describe('localStorage mode (no auth)', () => {
  test.skip(isAuthEnabled(), 'runs against a build with auth off');

  test('dashboard loads without sign-in', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page).not.toHaveURL(/sign-in/);
    await expect(page.locator('body')).not.toContainText('Sign In');
  });

  for (const route of ['/sign-in', '/sign-up', '/reset-password', '/auth/mfa-setup']) {
    test(`${route} answers 404`, async ({ page }) => {
      const response = await page.goto(route);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
      expect(response?.status()).toBe(404);
    });
  }

  // Only an unmatched URL keeps app/not-found's title: a page that calls notFound() while
  // rendering gets the root title back once it hydrates.
  test('an unknown URL answers 404 with its own title', async ({ page }) => {
    const response = await page.goto('/nope');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page).toHaveTitle('Not Found | PrismOS');
    expect(response?.status()).toBe(404);
  });
});

// The auth pages exist only in a build with NEXT_PUBLIC_AUTH_ENABLED=true (set it for Playwright too);
// CI's db-e2e job runs them. They create no account, so db-mode.spec.ts's first sign-up stays the owner.
test.describe('auth UI components', () => {
  test.skip(!isAuthEnabled(), 'needs a build with NEXT_PUBLIC_AUTH_ENABLED=true');

  test('sign-in form has email, password, and passkey button', async ({ page }) => {
    await page.goto('/sign-in');
    await expect(page.getByText(/experimental preview/)).toHaveCount(1);
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /passkey/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /sign up/i })).toBeVisible();
  });

  test('sign-up form has name, email and password, and no invite field', async ({ page }) => {
    await page.goto('/sign-up');
    await expect(page.getByLabel(/name/i)).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
    await expect(page.getByLabel(/invite|token/i)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /sign in/i })).toBeVisible();
  });

  test('a link with an unknown invite shows no form', async ({ page }) => {
    await page.goto('/sign-up?token=test-invite-token');
    await expect(page.getByRole('heading', { level: 1, name: 'This invite is not valid.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create Account' })).toHaveCount(0);
  });

  test('sign-in form shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /sign in/i }).first().click();
    await expect(page.locator('body')).toContainText(/email|password/i);
  });

  test('sign-up form shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByRole('button', { name: /sign up|create|register/i }).first().click();
    await expect(page.locator('body')).toContainText(/email|password|name/i);
  });

  test('sign-in page links to sign-up', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('link', { name: /sign up/i }).click();
    await expect(page).toHaveURL(/sign-up/);
  });

  test('sign-up page links to sign-in', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByRole('link', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/sign-in/);
  });
});

test.describe('runtime endpoints', () => {
  test('health endpoint returns ok', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.mode).toBe(isAuthEnabled() ? 'db' : 'localStorage');
  });

  test('ready endpoint returns safe readiness diagnostics', async ({ request }) => {
    const response = await request.get('/api/ready');
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.status).toBe('ready');
    expect(body.app).toBe('prismos');
    expect(body.mode).toBe(isAuthEnabled() ? 'db' : 'localStorage');
    expect(JSON.stringify(body)).not.toMatch(/secret|token|password|key/i);
  });
});
