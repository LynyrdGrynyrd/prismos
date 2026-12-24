import { test, expect, type Locator } from '@playwright/test';

// Controls are big enough to hit with a finger (WCAG 2.5.8 and the 44 px advice), without
// changing how they look. Icon buttons keep their icon and grow an invisible hit area, so the
// check hit-tests points around the control instead of reading its box.
const FLAGSHIP = '/pipeline/proj-hffr-pa6';

/** True when every point of a size × size square centred on the control lands on it. */
async function hitsSquare(control: Locator, size: number) {
  return control.evaluate((el, half) => {
    const box = el.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    return [
      [-half, -half],
      [half, -half],
      [-half, half],
      [half, half],
    ].every(([dx, dy]) => {
      const hit = document.elementFromPoint(cx + dx!, cy + dy!);
      return hit !== null && (hit === el || el.contains(hit));
    });
  }, size / 2 - 1);
}

test.describe('Touch targets at 375px', () => {
  test.use({ viewport: { width: 375, height: 800 }, hasTouch: true });

  test('a citation is a 44px button that opens its sources on tap', async ({ page }) => {
    await page.goto('/portfolio');
    const citation = page.getByRole('button', { name: /^Show \d+ (source|sources)$/ }).first();
    await citation.scrollIntoViewIfNeeded();
    await expect(citation).toBeVisible();
    expect(await citation.evaluate((el) => el.tagName)).toBe('BUTTON');
    expect(await hitsSquare(citation, 44)).toBe(true);
    await citation.tap();
    await expect(page.getByRole('tooltip')).toContainText(/Source/);
    // It stays open: Radix closes a tooltip on click unless the tap handler keeps it.
    await page.waitForTimeout(500);
    await expect(citation).toHaveAttribute('data-state', /open/);
  });

  test('a Pipeline column info button opens its tooltip on tap', async ({ page }) => {
    await page.goto('/pipeline');
    const about = page.getByRole('button', { name: 'About PI' });
    await about.scrollIntoViewIfNeeded();
    await about.tap();
    await expect(page.getByRole('tooltip')).toContainText(/Productivity index/);
    await page.waitForTimeout(500);
    await expect(about).toHaveAttribute('data-state', /open/);
  });

  test('the dialog Close button is a 44px target', async ({ page }) => {
    await page.goto('/pipeline');
    await page.getByRole('button', { name: /Add Project/ }).first().click();
    const dialog = page.getByRole('dialog');
    const close = dialog.getByRole('button', { name: 'Close' });
    await expect(close).toBeVisible();
    // The dialog zooms in; measure once it has landed.
    await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    expect(await hitsSquare(close, 44)).toBe(true);
  });

  test('filter chips and the edit selects are at least 32px tall', async ({ page }) => {
    await page.goto('/portfolio');
    const chips = page.getByRole('group', { name: 'Filter by innovation type' }).getByRole('button');
    await expect(chips.first()).toBeVisible();
    for (const chip of await chips.all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(32);

    await page.goto(FLAGSHIP);
    await page.getByRole('button', { name: 'Edit project' }).click();
    for (const name of ['Process variant', 'Track type']) {
      const select = page.getByRole('combobox', { name });
      await expect(select).toBeVisible();
      expect((await select.boundingBox())!.height, name).toBeGreaterThanOrEqual(32);
    }
  });
});

test.describe('Citation hit areas at 375px', () => {
  test.use({ viewport: { width: 375, height: 800 }, hasTouch: true });

  test('a second tap closes an open citation', async ({ page }) => {
    await page.goto('/portfolio');
    const citation = page.getByRole('button', { name: /^Show \d+ (source|sources)$/ }).first();
    await citation.scrollIntoViewIfNeeded();
    await citation.tap();
    await expect(citation).toHaveAttribute('data-state', /open/);
    await citation.tap();
    await expect(citation).toHaveAttribute('data-state', 'closed');
  });

  test("a citation's hit area does not cover the control below it", async ({ page }) => {
    await page.goto('/scenarios');
    const select = page.locator('#optimizer-method');
    await select.scrollIntoViewIfNeeded();
    const covered = await select.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const misses: number[] = [];
      for (let x = box.left + 2; x < box.right - 2; x += 4) {
        const hit = document.elementFromPoint(x, box.top + 2);
        if (!hit || !(hit === el || el.contains(hit))) misses.push(Math.round(x - box.left));
      }
      return misses;
    });
    expect(covered).toEqual([]);
  });
});

test('every column of the pipeline sorts from a target of at least 24 by 24 px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/pipeline');
  for (const name of ['Name', 'Stage', 'Innovation Type', 'Status', 'TRL', 'PRISM Score', 'Ps (PRISM estimate)', 'ECV', 'PI']) {
    const box = (await page.getByRole('columnheader', { name, exact: true }).getByRole('button', { name, exact: true }).boundingBox())!;
    expect(box.width, name).toBeGreaterThanOrEqual(24);
    expect(box.height, name).toBeGreaterThanOrEqual(24);
  }
});

test('Enter on a citation shows its sources', async ({ page }) => {
  await page.goto('/portfolio');
  const citation = page.getByRole('button', { name: /^Show \d+ (source|sources)$/ }).first();
  await citation.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tooltip')).toContainText(/Source/);
});
