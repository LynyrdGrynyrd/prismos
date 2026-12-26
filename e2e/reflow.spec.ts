import { test, expect, type Page } from '@playwright/test';
import { PRISM_CRITERIA } from '../modules/prism/model/prism-criteria';

// No page scrolls sideways at the widths people use (WCAG 1.4.10 reflow).
// Wide content (a formula, a tab list, a table) scrolls in its own region instead.
const FLAGSHIP = '/pipeline/proj-hffr-pa6';
const CASES = [
  { route: '/pipeline', width: 375 },
  { route: '/pipeline', width: 768 },
  { route: '/methodology/prism', width: 390 },
  { route: '/', width: 320 },
  { route: '/', width: 375 },
  { route: FLAGSHIP, width: 320 },
  { route: `${FLAGSHIP}/prism`, width: 320 },
  { route: `${FLAGSHIP}/financials`, width: 320 },
  { route: '/scenarios', width: 320 },
  { route: '/portfolio/review', width: 320 },
  { route: '/strategy', width: 320 },
];

async function sidewaysScroll(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const { route, width } of CASES) {
  test(`${route} does not scroll sideways at ${width}px`, { tag: width === 375 ? '@engines' : [] }, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Below 0 where the engine draws a scrollbar beside the page.
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  });
}

// The Estimate Pc dialog lists Table 1's 21 printed bullets: on a small phone each estimate dialog
// stays inside the screen and scrolls to its buttons.
test('the Estimate dialogs stay on screen and scroll to Cancel at 375 x 667', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${FLAGSHIP}/financials`);
  for (const name of ['Estimate Pc', 'Estimate Pt']) {
    await page.getByRole('button', { name }).click();
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toBeVisible();
    // The dialog slides in from above: measure where it settles.
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    const box = (await dialog.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(667);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  }
});

// A phone held sideways: the form is taller than the screen, so the dialog scrolls to its buttons.
test('the Submit Idea dialog stays on screen and scrolls to its button at 734 x 343', { tag: '@engines' }, async ({ page }) => {
  await page.setViewportSize({ width: 734, height: 343 });
  await page.goto('/ideas');
  await page.getByRole('button', { name: 'Submit Idea' }).click();
  const dialog = page.getByRole('dialog', { name: 'Submit an Idea' });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  const box = (await dialog.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(343);
  const submit = dialog.getByRole('button', { name: 'Submit Idea' });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport({ ratio: 1 });
});

test('the PRISM page title wraps instead of cutting off at 768px', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`${FLAGSHIP}/prism`);
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toBeVisible();
  expect(await h1.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('the Gate Reviews header wraps instead of overflowing at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(FLAGSHIP);
  await expect(page.getByRole('status').filter({ hasText: 'Brief complete' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New Review' })).toBeVisible();
  const row = page.getByRole('heading', { name: 'Gate Reviews', level: 2 }).locator('xpath=../..');
  expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});

test('each PRISM criterion row keeps its score inside the card at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto(`${FLAGSHIP}/prism`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  for (const criterion of PRISM_CRITERIA) {
    const row = page.locator('button[aria-expanded]').filter({ hasText: criterion.name });
    await expect(row).toBeVisible();
    const fit = await row.evaluate((el) => {
      const card = el.parentElement!.getBoundingClientRect().right;
      const ends = [...el.querySelectorAll('*')].map((child) => child.getBoundingClientRect().right);
      const name = el.firstElementChild!;
      return {
        scroll: el.scrollWidth - el.clientWidth,
        nameSpill: name.scrollWidth - name.clientWidth,
        past: Math.max(...ends) - card,
      };
    });
    expect(fit.scroll, criterion.name).toBe(0);
    expect(fit.nameSpill, criterion.name).toBe(0);
    expect(fit.past, criterion.name).toBeLessThanOrEqual(0);
  }
});

// A 1-10 row takes its columns from its own width: at 1024px the form column is narrow beside the
// results, so it keeps rows of 5 there too. 32px is the touch-target floor for small controls.
for (const width of [320, 700, 1024, 1280]) {
  test(`each PRISM score button stays in its column, 32px or wider, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${FLAGSHIP}/prism`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Open every criterion, so each sub-factor's row is laid out.
    for (const criterion of PRISM_CRITERIA) {
      const row = page.locator('button[aria-expanded]').filter({ hasText: criterion.name });
      if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
      await expect(row).toHaveAttribute('aria-expanded', 'true');
    }
    const rows = page.getByRole('toolbar', { name: / score$/ });
    await expect(rows).toHaveCount(20);
    const misfits = await rows.evaluateAll((toolbars) =>
      toolbars.flatMap((toolbar) => {
        const boxes = [...toolbar.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
        // A button's right edge reaching the next one's left edge in the same row: they touch or overlap.
        const touching = boxes.some((box, i) => {
          const next = boxes[i + 1];
          return next !== undefined && Math.abs(next.top - box.top) < 1 && box.right >= next.left;
        });
        const narrowest = Math.min(...boxes.map((box) => box.width));
        const spill = toolbar.scrollWidth - toolbar.clientWidth;
        return touching || spill > 0 || narrowest < 32
          ? [`${toolbar.getAttribute('aria-label')}: spill ${spill}, narrowest ${narrowest.toFixed(1)}`]
          : [];
      }),
    );
    expect(misfits).toEqual([]);
  });
}

// A 0-10 VBS row is one row of 11 once its card has room, never ten and a lone 10, and its
// buttons stay 32px or wider at every width.
for (const width of [320, 768, 1280]) {
  test(`each VBS score row fits without a lone 10, 32px or wider, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${FLAGSHIP}/prism`);
    const rows = page.getByRole('region', { name: 'Value-Based Scorecard' }).getByRole('toolbar');
    await expect(rows).toHaveCount(10);
    const misfits = await rows.evaluateAll((toolbars) =>
      toolbars.flatMap((toolbar) => {
        const boxes = [...toolbar.querySelectorAll('button')].map((b) => b.getBoundingClientRect());
        const rowTops = [...new Set(boxes.map((box) => Math.round(box.top)))];
        const lastRow = boxes.filter((box) => Math.round(box.top) === rowTops.at(-1)).length;
        const narrowest = Math.min(...boxes.map((box) => box.width));
        const spill = toolbar.scrollWidth - toolbar.clientWidth;
        return spill > 0 || narrowest < 32 || (rowTops.length > 1 && lastRow < 2)
          ? [`${toolbar.getAttribute('aria-label')}: ${rowTops.length} rows, last ${lastRow}, narrowest ${narrowest.toFixed(1)}`]
          : [];
      }),
    );
    expect(misfits).toEqual([]);
    // At 1280px the card has room for one row of 11; at 768px the sidebar leaves it rows of 8 and 3.
    if (width === 1280) {
      const rowsPerToolbar = await rows.evaluateAll((toolbars) =>
        toolbars.map((toolbar) => new Set([...toolbar.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top))).size),
      );
      expect(rowsPerToolbar).toEqual(Array(10).fill(1));
    }
  });
}

test('the landing page shows its one button without scrolling at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Open the sample portfolio' })).toBeInViewport({ ratio: 1 });
});

test('the PRISM formula scrolls in its own named region at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/methodology/prism');
  const formula = page.getByRole('region', { name: 'Formula' }).first();
  await expect(formula).toBeVisible();
  await formula.focus();
  await expect(formula).toBeFocused();
});

// Text-only zoom to 200% (WCAG 1.4.4). Cards stack sooner and long values wrap, so no
// page scrolls sideways and no figure is cut off.
for (const route of ['/pipeline', FLAGSHIP, `${FLAGSHIP}/prism`, '/methodology/prism', `${FLAGSHIP}/financials`]) {
  test(`${route} fits with text at 200% on a 1440px screen`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    // Charts resize to their new box a moment after the text grows; measure once that settles.
    await page.waitForFunction(
      () =>
        new Promise<boolean>((resolve) => {
          const before = document.documentElement.scrollWidth;
          setTimeout(() => resolve(document.documentElement.scrollWidth === before), 300);
        }),
    );

    expect(await sidewaysScroll(page)).toBe(0);
    // A card value is cut when it spills its own box or its card, or wraps. Values inside a region
    // that scrolls on its own (a wide table) are left to that region.
    const cut = await page.locator('main').evaluate((main) => {
      const scrolls = (el: HTMLElement) => {
        for (let up = el.parentElement; up && up !== main; up = up.parentElement) {
          if (['auto', 'scroll'].includes(getComputedStyle(up).overflowX)) return true;
        }
        return false;
      };
      const lines = (el: HTMLElement) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      };
      return [...main.querySelectorAll<HTMLElement>('.bg-card .tabular-nums')]
        .filter((el) => !scrolls(el))
        .filter(
          (el) =>
            el.scrollWidth > el.clientWidth ||
            el.getBoundingClientRect().right > el.closest('.bg-card')!.getBoundingClientRect().right + 0.5 ||
            // A figure split over two lines ("$8,124," / "537") reads as two numbers.
            lines(el) > 1,
        )
        .map((el) => el.textContent);
    });
    expect(cut).toEqual([]);
  });
}

test('the financials show the gate ECV and no ECV Two-Factor', async ({ page }) => {
  await page.goto(`${FLAGSHIP}/financials`);
  await expect(page.getByText('Gate 4 formula')).toBeVisible();
  await expect(page.getByText('ECV Two-Factor')).toHaveCount(0);
});

// On a phone the pipeline lists each project's stage, ECV and PI with nothing to scroll sideways to.
test('the Pipeline shows stage, ECV and PI for each project at 375px', { tag: '@engines' }, async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/pipeline');
  const row = page.getByRole('row').filter({ hasText: 'Halogen-Free Flame-Retardant PA6' });
  await expect(row.getByText('Testing', { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(row.getByText('Active', { exact: true }).filter({ visible: true })).toBeVisible();
  // The name's cell, the ECV and the PI, all inside the screen.
  const cells = row.getByRole('cell');
  await expect(cells).toHaveCount(3);
  await expect(cells.nth(1)).toHaveText(/^\$\d/);
  await expect(cells.nth(2)).toHaveText(/^\d+\.\d\d$/);
  const box = (await cells.nth(2).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(375);
});
