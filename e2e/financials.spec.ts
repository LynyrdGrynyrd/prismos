import { test, expect, type Page } from '@playwright/test';

import { loadCooperCaseStudies } from './demo-data';
import { collectErrors } from './page-errors';

const FINANCIALS = '/pipeline/proj-robo-picker/financials';

/** Fills one field and leaves it, which saves it. */
async function enter(page: Page, label: string, value: string) {
  await page.getByLabel(label, { exact: true }).fill(value);
  await page.keyboard.press('Tab');
}

/** Pastes as a spreadsheet does: the text on a clipboard event. Firefox's constructor takes no `clipboardData`, so it is set afterwards. */
async function paste(page: Page, label: string, text: string) {
  await page.getByLabel(label, { exact: true }).focus();
  await page.getByLabel(label, { exact: true }).evaluate((field, copied) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', copied);
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    field.dispatchEvent(event);
  }, text);
}

test.describe('Financials', { tag: '@engines' }, () => {
  let errors: string[];
  test.beforeEach(async ({ page }) => {
    errors = [];
    collectErrors(page, errors);
    await loadCooperCaseStudies(page);
    await page.goto(FINANCIALS);
  });
  test.afterEach(() => expect(errors).toEqual([]));

  test('the money entered reads back as an ECV, a PI and a chance of a gain, after a reload too', async ({ page }) => {
    // Out with what the sample has: without a cash flow there is no ECV, and no $0 in its place.
    await expect(page.getByText(/on average\. \d+% chance of a gain\./)).toBeVisible();
    for (const field of await page.getByLabel(/^Cash flow in year/).all()) {
      await field.fill('');
      await field.press('Tab');
    }
    await expect(page.getByText('Needs a cash flow')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What Can Happen' })).toHaveCount(0);

    await enter(page, 'Development plan ($)', '550,000');
    await enter(page, 'Development estimate (D, $)', '600,000');
    await enter(page, 'Development spent ($)', '300,000');
    await enter(page, 'Testing estimate (V, $)', '700,000');
    await enter(page, 'Launch estimate (C, $)', '500,000');
    await enter(page, 'Discount rate (risk-free, %)', '0');
    await enter(page, 'Pd (development success, %)', '62.5');
    await enter(page, 'Pv (validation success, %)', '80');
    await enter(page, 'Pc (commercial success, not Ps, %)', '60');

    // Two years typed, Enter between them, and three pasted below: $8M at launch.
    await page.getByLabel('Cash flow in year 1', { exact: true }).focus();
    await page.keyboard.type('1600000');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Cash flow in year 2', { exact: true })).toBeFocused();
    await page.keyboard.type('1600000');
    await page.keyboard.press('Enter');
    await paste(page, 'Cash flow in year 3', '$1,600,000\r\n1600000\r\n1,600,000\r\n');
    await expect(page.getByLabel('Cash flow in year 5', { exact: true })).toBeFocused();

    // By hand: 8M x 0.3 - 500K x 0.5 - 700K x 0.625 - 300K still to spend, over 1.5M still ahead.
    const readsBack = async () => {
      await expect(page.getByTestId('pv-display')).toHaveText('$8,000,000');
      await expect(page.getByText('$1.4M on average. 30% chance of a gain.')).toBeVisible();
      await expect(page.getByText('$1,412,500', { exact: true })).toBeVisible();
      await expect(page.getByText('0.94', { exact: true })).toBeVisible();
      await expect(page.getByText('ECV ÷ $1,500,000 still ahead')).toBeVisible();
      await expect(page.getByRole('list', { name: '70% Chance of a Loss, Up to $1.5M' })).toBeVisible();
    };
    await readsBack();
    await page.reload();
    await readsBack();
    await expect(page.getByLabel('Development plan ($)')).toHaveValue('550,000');
    await expect(page.getByLabel('Development spent ($)')).toHaveValue('300,000');

    // Taking the spend back out leaves the field empty, not $0, and the whole of D is ahead again.
    await enter(page, 'Development spent ($)', '');
    await expect(page.getByText('$1,112,500', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Development spent ($)')).toHaveValue('');
    await expect(page.getByText('$1,112,500', { exact: true })).toBeVisible();
  });

  test('a removed year comes back with Undo', async ({ page }) => {
    const headline = page.getByText(/on average\. \d+% chance of a gain\./);
    const before = await headline.textContent();
    const year1 = page.getByLabel('Cash flow in year 1', { exact: true });
    const amount = await year1.inputValue();
    await page.getByRole('button', { name: 'Remove year 1' }).click();
    await expect(year1).toHaveCount(0);
    await expect(headline).not.toHaveText(before!);

    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(year1).toHaveValue(amount);
    await expect(headline).toHaveText(before!);
  });

  test("a group estimate goes in as the average, with what it rests on and the ECV it gives", async ({ page }) => {
    await page.getByRole('button', { name: 'Group estimate' }).click();
    const dialog = page.getByRole('dialog', { name: 'Group Estimate' });
    for (const [name, estimate] of [['Ana', '40'], ['Ben', '50']] as const) {
      await dialog.getByLabel('Name').fill(name);
      await dialog.getByLabel('Estimate (%)').fill(estimate);
      await page.keyboard.press('Enter');
      await expect(dialog.getByLabel('Name')).toBeFocused();
    }
    await dialog.getByRole('button', { name: 'Show estimates' }).click();
    await expect(dialog.getByRole('list', { name: 'Estimates, low to high' }).getByRole('listitem')).toHaveText(['40%', '50%']);
    // Cooper's Robo-Picker at Gate 3, by hand: 8M x 0.225 - 500K x 0.5 - 700K x 0.625 - 600K.
    await expect(dialog.getByText('$1.1M → $513K')).toBeVisible();
    await dialog.getByRole('button', { name: 'Use 45.0%' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Group estimate' })).toBeFocused();

    const holds = async () => {
      await expect(page.getByLabel('Pc (commercial success, not Ps, %)')).toHaveValue('45');
      await expect(page.getByText(/^Group estimate of 2, .* · 40% to 50% · was 60%$/)).toBeVisible();
      await expect(page.getByText('$512,500', { exact: true })).toBeVisible();
    };
    await holds();
    await page.reload();
    await holds();

    // A value typed since is not the group's.
    await enter(page, 'Pc (commercial success, not Ps, %)', '55');
    await expect(page.getByText(/^Group estimate of/)).toHaveCount(0);
  });

  test('an edit puts a saved Monte Carlo run out of date, and it can run again', async ({ page }) => {
    const tab = page.getByRole('tab', { name: 'Monte Carlo' });
    await tab.click();
    await page.getByRole('button', { name: 'Run 10,000 Simulations' }).click();
    await page.getByRole('button', { name: 'Save Results' }).click();
    await page.getByRole('tab', { name: 'ECV Analysis' }).click();
    await tab.click();
    await expect(page.getByRole('heading', { name: 'Last Saved Results' })).toBeVisible();

    await page.getByRole('tab', { name: 'ECV Analysis' }).click();
    await enter(page, 'Pc (commercial success, not Ps, %)', '40');
    await tab.click();
    await expect(page.getByText('Out of date.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Last Saved Results' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Run Again' }).click();
    await expect(page.getByRole('heading', { name: 'ECV Distribution' })).toBeVisible();
  });
});
