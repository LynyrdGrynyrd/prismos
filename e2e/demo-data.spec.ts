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
