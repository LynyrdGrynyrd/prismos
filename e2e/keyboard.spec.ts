import { test, expect, type Page } from '@playwright/test';

/** Keyboard paths through the showcase (Wave 4: P-10, U-01, U-02, U-03). */

type Rgb = [number, number, number];

function rgb(css: string): Rgb {
  const [r, g, b] = (css.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  return [r ?? 0, g ?? 0, b ?? 0];
}

function contrast(a: Rgb, b: Rgb): number {
  const luminance = (c: Rgb) => {
    const [r, g, bl] = c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as Rgb;
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Presses Tab until `target` has focus, at most `limit` times. */
async function tabTo(page: Page, isTarget: () => Promise<boolean>, limit = 25) {
  for (let i = 0; i < limit; i++) {
    if (await isTarget()) return;
    await page.keyboard.press('Tab');
  }
  expect(await isTarget()).toBe(true);
}

test.describe('Keyboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  });

  test('a sidebar link shows its focus ring on the sidebar in the light theme (U-01)', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('button', { name: 'Start Fresh' })).toBeVisible();
    const link = page.locator('[data-sidebar="menu-button"]', { hasText: 'Dashboard' });
    await tabTo(page, () => link.evaluate((el) => el === document.activeElement));

    // box-shadow lists every Tailwind shadow layer; the ring is the one with a spread.
    const shadow = await link.evaluate((el) => getComputedStyle(el).boxShadow);
    const ring = shadow.match(/(rgba?\([^)]*\)) 0px 0px 0px [1-9][\d.]*px/)?.[1];
    const sidebar = await page.locator('[data-sidebar="sidebar"]').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(ring).toBeDefined();
    expect(contrast(rgb(ring ?? ''), rgb(sidebar))).toBeGreaterThanOrEqual(3);
  });

  test('sorts the pipeline from the keyboard (U-02)', async ({ page }) => {
    await page.goto('/pipeline');
    const rows = page.getByRole('table').getByRole('row');
    await expect(rows.nth(1)).toBeVisible();
    const before = await rows.allInnerTexts();

    await page.getByPlaceholder('Search projects...').focus();
    await tabTo(page, () => page.evaluate(() => document.activeElement?.closest('th') !== null));
    const header = page.locator('th', { has: page.locator(':focus') });
    await page.keyboard.press('Enter');

    await expect(header).not.toHaveAttribute('aria-sort', 'none');
    expect(await rows.allInnerTexts()).not.toEqual(before);
  });

  test('each header is named by its label, and a click anywhere in it sorts (U-02)', async ({ page }) => {
    await page.goto('/pipeline');
    // Chromium names a header from all its content: the info button's name was added to it.
    const header = page.getByRole('columnheader', { name: 'PRISM Score', exact: true });
    await expect(header).toHaveCount(1);

    // Stage is not the default sort; its empty right edge is well clear of the label.
    const stage = page.getByRole('columnheader', { name: 'Stage', exact: true });
    await expect(stage).toHaveAttribute('aria-sort', 'none');
    const box = await stage.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;
    await page.mouse.click(box.x + box.width - 4, box.y + box.height / 2);
    await expect(stage).toHaveAttribute('aria-sort', 'ascending');
  });

  test('adds a project from the keyboard and lands on it (U-03)', async ({ page }) => {
    await page.goto('/pipeline');
    const open = page.getByRole('button', { name: 'Add Project' });
    await open.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();

    await page.keyboard.press('Enter');
    await dialog.getByPlaceholder('Project name').fill('Keyboard project');
    await dialog.getByPlaceholder('Lead name').fill('E2E Lead');
    await dialog.getByPlaceholder('Sponsor name').fill('E2E Sponsor');
    await dialog.getByPlaceholder('Project summary and objectives').fill('Added from the keyboard.');
    await dialog.getByRole('button', { name: 'Add Project' }).focus();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/\/pipeline\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Keyboard project' })).toBeFocused();
  });

  // A Select inside a dialog: the dialog's focus trap must let the Select's list hold focus. Radix
  // primitives on different versions of their shared internals break this (two focus traps).
  test('picks a stage in the New Project dialog from the keyboard', async ({ page }) => {
    await page.goto('/pipeline');
    await page.getByRole('button', { name: 'Add Project' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New Project' });
    // Track, variant, stage, type.
    const stage = dialog.getByRole('combobox').nth(2);
    await expect(stage).toHaveText('Discovery');
    await stage.focus();
    await page.keyboard.press('Enter');
    const list = page.getByRole('listbox');
    await expect(list.getByRole('option', { name: 'Discovery' })).toBeFocused();

    // The open list drops keys until it is placed, so press until the next option has focus.
    await expect(async () => {
      await page.keyboard.press('ArrowDown');
      await expect(list.getByRole('option', { name: 'Scoping' })).toBeFocused({ timeout: 250 });
    }).toPass({ timeout: 5000 });
    await page.keyboard.press('Enter');
    await expect(list).toBeHidden();
    await expect(dialog).toBeVisible();
    await expect(stage).toHaveText('Scoping');
    await expect(stage).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await expect(dialog).toBeVisible();
  });

  test('scores with one tab stop per sub-factor and the arrow keys (P-10)', async ({ page }) => {
    await page.goto('/pipeline/proj-hffr-pa6/prism');
    const total = page.getByText('Total PRISM Score').locator('../..');
    await expect(total).toContainText('/ 100');
    const before = (await total.textContent()) ?? '';

    // The first criterion opens with the page.
    await expect(page.getByRole('button', { name: /Weight \d+%/ }).first()).toHaveAttribute('aria-expanded', 'true');
    const groups = page.getByRole('toolbar', { name: / score$/ });
    await groups.nth(0).locator('[tabindex="0"]').focus();
    await page.keyboard.press('Tab');
    await expect(groups.nth(1).locator(':focus')).toHaveCount(1);

    await page.keyboard.press('ArrowRight');
    await expect(total).toHaveText(before);
    await page.keyboard.press('Enter');
    await expect(total).not.toHaveText(before);
  });

  test('the tour walks six steps, and Finish hands focus back to Take a Tour, which stays (U-14, U-18)', async ({ page }) => {
    await page.goto('/dashboard');
    const starter = page.getByRole('button', { name: 'Take a Tour' });
    await starter.focus();
    await page.keyboard.press('Enter');
    const popover = page.locator('.driver-popover');
    const progress = popover.locator('.driver-popover-progress-text');
    await expect(progress).toHaveText('1 of 6');
    for (let step = 2; step <= 6; step++) {
      await popover.locator('.driver-popover-next-btn').click();
      await expect(progress).toHaveText(`${step} of 6`);
    }
    await expect(popover.locator('.driver-popover-title')).toHaveText('Methodology');
    await popover.getByRole('button', { name: 'Finish' }).click();
    await expect(popover).toHaveCount(0);
    await expect(starter).toBeFocused();
  });

  test('Escape after stepping with the keyboard closes the tour and hands focus back to Take a Tour (U-14)', async ({ page }) => {
    await page.goto('/dashboard');
    const starter = page.getByRole('button', { name: 'Take a Tour' });
    await starter.focus();
    await page.keyboard.press('Enter');
    const next = page.locator('.driver-popover-next-btn');
    await tabTo(page, () => next.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Enter');
    await expect(page.locator('.driver-popover-progress-text')).toHaveText(/^2 of/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.driver-popover')).toHaveCount(0);
    await expect(starter).toBeFocused();
  });
});
