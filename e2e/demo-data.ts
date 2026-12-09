import { expect, type Page } from '@playwright/test';

/**
 * Swaps the default sample data for the Cooper case studies (Robo-Picker,
 * NovaBind, FlexSeal, CleanBurn...) through Settings > Data Management.
 */
export async function loadCooperCaseStudies(page: Page): Promise<void> {
  // Let the first-visit seed finish, or it could land on top of the Cooper set.
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Data Management' }).click();
  await page.getByRole('button', { name: 'Load Cooper Case Studies' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace all data' }).click();
  await expect(page.getByText('Cooper Case Studies loaded')).toBeVisible();
}
