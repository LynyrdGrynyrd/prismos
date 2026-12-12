import { test, expect } from '@playwright/test';

// S-06: the strategy page writes objectives and bucket targets through the DAL once, and they survive a reload.
test.describe('Strategy page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
  });

  test('the sidebar link is reached and followed with the keyboard', async ({ page }) => {
    await page.goto('/dashboard');
    const link = page.getByRole('complementary', { name: 'Sidebar' }).getByRole('link', { name: 'Strategy' });
    await expect(link).toBeVisible();
    for (let tab = 0; tab < 20 && !(await link.evaluate((el) => el === document.activeElement)); tab++) {
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/strategy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Strategy' })).toBeVisible();
  });

  test('an added objective is saved once and survives a reload', async ({ page }) => {
    await page.goto('/strategy');
    await expect(page.getByRole('article')).toHaveCount(4);

    await page.getByRole('button', { name: 'Add Objective' }).click();
    const dialog = page.getByRole('dialog', { name: 'New Objective' });
    await dialog.getByLabel(/^Title/).fill('Cut sample lead time');
    await dialog.getByRole('button', { name: 'Add Key Result' }).click();
    const result = dialog.getByRole('group', { name: 'Key result 1' });
    await result.getByLabel(/^Title/).fill('Median days to ship a sample');
    await result.getByLabel('Baseline').fill('20');
    await result.getByLabel('Target').fill('10');
    await result.getByLabel('Current').fill('15');
    await dialog.getByRole('button', { name: 'Add Objective' }).click();
    await expect(dialog).toBeHidden();

    await page.reload();
    const card = page.getByRole('article', { name: 'Cut sample lead time' });
    await expect(card).toHaveCount(1);
    await expect(card.getByText('50%').first()).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(5);
    const stored = await page.evaluate(
      () => (JSON.parse(localStorage.getItem('prismos-objectives') ?? '[]') as { title: string }[]).map((o) => o.title),
    );
    expect(stored.filter((title) => title === 'Cut sample lead time')).toHaveLength(1);
  });

  test('a held Enter on Add Objective adds one objective and does not reopen the dialog', async ({ page }) => {
    await page.goto('/strategy');
    await expect(page.getByRole('article')).toHaveCount(4);
    await page.getByRole('button', { name: 'Add Objective' }).click();
    const dialog = page.getByRole('dialog', { name: 'New Objective' });
    await dialog.getByLabel(/^Title/).fill('Held Enter');
    await dialog.getByRole('button', { name: 'Add Objective' }).focus();

    // Each down after the first repeats, as a held key does; they outlast the dialog's close.
    for (let i = 0; i < 10; i++) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(50);
    }
    await page.keyboard.up('Enter');

    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('article', { name: 'Held Enter' })).toHaveCount(1);
    await expect(page.getByRole('article')).toHaveCount(5);
  });

  test('bucket targets save on /strategy and survive a reload', async ({ page }) => {
    await page.goto('/strategy');
    const first = page.getByRole('spinbutton').first();
    const last = page.getByRole('spinbutton').last();
    const [a, b] = [Number(await first.inputValue()), Number(await last.inputValue())];
    await first.fill(String(a + 5));
    await last.fill(String(b - 5));
    await expect(page.getByText('Total: 100%')).toBeVisible();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Bucket targets saved')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('spinbutton').first()).toHaveValue(String(a + 5));
    await expect(page.getByRole('spinbutton').last()).toHaveValue(String(b - 5));
  });
});
