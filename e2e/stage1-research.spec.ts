import { test, expect } from '@playwright/test';

// docs/specs/prism-ai.md, P-06: Cooper and Brem's Stage 1 tasks as steps the team reviews in turn.
const FINDINGS = 'Served market about $300M in E&E connectors, growing 6% a year.';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('a reviewed Stage 1 step unlocks the next, survives a reload and reaches both prompts', async ({ page }) => {
  await page.goto('/pipeline/proj-hffr-pa6/prism');
  await page.getByRole('button', { name: 'Generate AI Prompt' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('tab', { name: 'Stage 1 research' }).click();

  const market = dialog.getByRole('listitem').filter({ hasText: '1. Market' });
  const voice = dialog.getByRole('listitem').filter({ hasText: '2. Customer voice' });
  await expect(voice.getByRole('button', { name: 'Copy prompt: Customer voice' })).toBeDisabled();
  await market.getByRole('button', { name: 'Copy prompt: Market' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Stop after this task.');

  await market.getByLabel('AI answer').fill('The AI says the market is $2B.');
  await market.getByLabel('Reviewed findings').fill(FINDINGS);
  await market.getByRole('checkbox', { name: 'Reviewed by the team' }).check();
  await expect(voice.getByRole('button', { name: 'Copy prompt: Customer voice' })).toBeEnabled();

  await page.reload();
  await page.getByRole('button', { name: 'Generate AI Prompt' }).click();
  await dialog.getByRole('tab', { name: 'Stage 1 research' }).click();
  await expect(market.getByText('Reviewed', { exact: true })).toBeVisible();
  await expect(market.getByLabel('Reviewed findings')).toHaveValue(FINDINGS);

  await voice.getByRole('button', { name: 'Copy prompt: Customer voice' }).click();
  const voicePrompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(voicePrompt).toContain(FINDINGS);
  expect(voicePrompt).toContain('These findings are simulated.');
  expect(voicePrompt).not.toContain('The AI says the market is $2B.');

  await dialog.getByRole('tab', { name: 'PRISM score' }).click();
  await expect(dialog.locator('.whitespace-pre-wrap')).toContainText('STAGE 1 EVIDENCE');
  await expect(dialog.locator('.whitespace-pre-wrap')).toContainText(FINDINGS);
});
