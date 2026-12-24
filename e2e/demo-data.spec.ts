import { test, expect } from '@playwright/test';

import { loadCooperCaseStudies } from './demo-data';

test('a new browser opens on the specialty-materials demo, and Settings swaps sets', async ({ page }) => {
  await page.goto('/pipeline');
  await expect(page.getByText('PCR-Ready Color Concentrate').first()).toBeVisible();

  await loadCooperCaseStudies(page);
  await page.goto('/pipeline');
  await expect(page.getByText('Robo-Picker Automated Sortation').first()).toBeVisible();
  await expect(page.getByText('PCR-Ready Color Concentrate')).toHaveCount(0);

  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await page.getByRole('button', { name: 'Load Specialty Materials' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.getByText('Specialty Materials loaded')).toBeVisible();
  await page.goto('/pipeline');
  await expect(page.getByText('PCR-Ready Color Concentrate').first()).toBeVisible();
  await expect(page.getByText('Robo-Picker Automated Sortation')).toHaveCount(0);
});

test('the flagship shows its Gate 3 and Gate 4 reviews, with deliverables and sign-offs, and all five brief fields complete (U-16)', async ({ page }) => {
  // Let the first-visit seed finish before opening its flagship.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/pipeline/proj-hffr-pa6');
  const main = page.getByRole('main');
  // The brief starts closed: its five fields would push the rest of the page away.
  await main.getByRole('button', { name: 'Toggle project brief' }).click();
  await expect(main.getByRole('status').filter({ hasText: /^Complete$/ })).toHaveCount(5);
  await expect(main.getByText(/needs:|Required for Gate/)).toHaveCount(0);
  await expect(main.getByText('No gate reviews recorded yet')).toHaveCount(0);
  await expect(main.getByRole('status', { name: '4 of 4 deliverables complete' })).toBeVisible();
  await expect(main.getByRole('status', { name: '3 of 3 deliverables complete' })).toBeVisible();
  await expect(main.getByRole('status', { name: '3 of 3 attendees signed off' })).toHaveCount(2);
});
