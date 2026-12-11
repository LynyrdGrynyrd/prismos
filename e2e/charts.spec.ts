import { test, expect, type Page } from '@playwright/test';

import { unnamedTabStops } from './axe';
import { loadCooperCaseStudies } from './demo-data';

// Charts follow AGENTS.md "Charts": a title that states the finding and a table
// with the same numbers. Recharts renders only in a browser, so check it here.
test.describe('Dashboard charts', () => {
  test('the portfolio map titles its finding and opens as a table', async ({ page }) => {
    await page.goto('/dashboard');
    const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
    await expect(map).toBeVisible();
    await expect(map.locator('svg text', { hasText: /^Bread & Butter$/ })).toHaveCount(1);

    await map.getByRole('button', { name: 'Table' }).click();
    await expect(map.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    await expect(map.getByRole('columnheader', { name: 'Quadrant' })).toBeVisible();
    await expect(map.getByRole('cell', { name: 'Pearl', exact: true }).first()).toBeVisible();
  });

  test('the stage funnel names its busiest stage and labels every stage, empty ones too', async ({ page }) => {
    await page.goto('/dashboard');
    const funnel = page.getByRole('figure', { name: /^\d+ Active, Most in / });
    await expect(funnel).toBeVisible();
    await expect(funnel.locator('.recharts-label-list text')).toHaveCount(7);
  });
});

test.describe('Portfolio charts', () => {
  test('strategic buckets mark each target and name the widest gap', async ({ page }) => {
    await page.goto('/portfolio');
    const buckets = page.getByRole('figure', { name: /Points (Over|Under) Target$|Within 5 Points of Target$/ });
    await expect(buckets).toBeVisible();
    await expect(buckets.locator('svg text', { hasText: /^Target$/ })).toHaveCount(1);
    await expect(buckets.getByText('Share of resources remaining, dollars')).toBeVisible();
    await expect(buckets.getByText('Excludes 1 on-hold project.')).toBeVisible();
    await expect(buckets.getByText(/pipeline ECV/)).toHaveCount(0);
  });

  test('the review pack prints the same bucket shares, none below 0%', async ({ page }) => {
    await page.goto('/portfolio/review');
    await expect(page.getByRole('figure', { name: 'Incremental Is 36 Points Under Target' })).toBeVisible();
    await expect(page.getByText('-4%')).toHaveCount(0);
  });
});

test.describe('Project charts', () => {
  test.beforeEach(async ({ page }) => {
    await loadCooperCaseStudies(page);
  });

  test('PRISM impact labels every criterion, and the radar opens from the keyboard', async ({ page }) => {
    await page.goto('/pipeline/proj-robo-picker/prism');
    const impact = page.getByRole('figure', { name: /Biggest (Strength|Weakness)|Neutral at 5/ });
    await expect(impact).toBeVisible();
    await expect(impact.locator('.recharts-label-list text')).toHaveCount(7);

    const radar = page.getByRole('button', { name: 'Criteria Radar' });
    await radar.focus();
    await page.keyboard.press('Enter');
    await expect(radar).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('figure', { name: /^(Scores Range From|Every Criterion Scores)/ })).toBeVisible();
  });

  test('Monte Carlo ticks land on round dollar amounts', async ({ page }) => {
    await page.goto('/pipeline/proj-robo-picker/financials');
    await page.getByRole('tab', { name: 'Monte Carlo' }).click();
    await page.getByRole('button', { name: /run/i }).first().click();
    const histogram = page.getByRole('figure', { name: /^ECV Is (Positive|Negative) in / });
    await expect(histogram).toBeVisible();
    const tickText = histogram.locator('.recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value');
    await expect(tickText.first()).toBeVisible();
    const ticks = await tickText.allTextContents();
    // "$1.5M" -> 1500000: ticks must be evenly spaced multiples of a 1, 2 or 5 step.
    const values = ticks.map((t) => {
      const m = /^(-?)\$([\d.]+)([KM]?)$/.exec(t);
      expect(m, t).not.toBeNull();
      const [, sign = '', num = '0', unit = ''] = m ?? [];
      return (sign ? -1 : 1) * Number(num) * ({ K: 1e3, M: 1e6 }[unit] ?? 1);
    });
    expect(values.length).toBeGreaterThan(1);
    const step = (values[1] ?? 0) - (values[0] ?? 0);
    expect([1, 2, 5]).toContain(Math.round(step / 10 ** Math.floor(Math.log10(step))));
    for (const v of values) expect(Math.abs(v / step - Math.round(v / step))).toBeLessThan(1e-9);
  });
});

// U-08: Recharts makes each chart a Tab stop (role "application"); it reads as its title.
test.describe('Chart names', () => {
  for (const route of ['/dashboard', '/portfolio', '/scenarios', '/pipeline/proj-hffr-pa6/prism', '/pipeline/proj-hffr-pa6/financials']) {
    test(`every Tab stop on ${route} has a name, and each chart reads as its title`, async ({ page }) => {
      await page.goto(route);
      if (route.endsWith('/prism')) await page.getByRole('button', { name: 'Criteria Radar' }).click();
      if (route.endsWith('/financials')) {
        await page.getByRole('tab', { name: 'Monte Carlo' }).click();
        await page.getByRole('button', { name: 'Run 10,000 Simulations' }).click();
      }
      const surfaces = page.locator('figure svg.recharts-surface');
      await expect(surfaces.first()).toBeVisible();
      await page.waitForLoadState('networkidle');

      expect(await unnamedTabStops(page)).toEqual([]);
      const pairs = await surfaces.evaluateAll((svgs) =>
        svgs.map((svg) => [svg.getAttribute('aria-label'), svg.closest('figure')?.querySelector('h3')?.textContent]),
      );
      expect(pairs.length).toBeGreaterThan(0);
      for (const [label, title] of pairs) expect(label).toBe(title);
    });
  }
});

// U-26: a chart click lands where it points.
test.describe('Chart clicks', () => {
  /** The text in one column of every /pipeline row. */
  async function column(page: Page, header: string) {
    const headers = await page.getByRole('columnheader').allTextContents();
    const i = headers.indexOf(header);
    expect(i, header).toBeGreaterThanOrEqual(0);
    return page.locator('tbody tr').evaluateAll((rows, n) => rows.map((r) => r.children[n]?.textContent?.trim()), i);
  }

  /** Opens /pipeline from the dashboard's Development bar, found by its label. */
  async function openDevelopmentBar(page: Page) {
    await page.goto('/dashboard');
    const funnel = page.getByRole('figure', { name: /^\d+ Active, Most in / });
    await expect(funnel.locator('.recharts-bar-rectangle').first()).toBeVisible();
    const i = (await funnel.locator('.recharts-yAxis-tick-labels text').allTextContents()).indexOf('Development');
    await funnel.locator('.recharts-bar-rectangle').nth(i).click();
    await expect(page).toHaveURL(/\/pipeline\?stage=development&/);
  }

  test('a Portfolio Map bubble opens its project', async ({ page }) => {
    await page.goto('/dashboard');
    const bubble = page.locator('#tour-bubble-chart .recharts-scatter-symbol').first();
    await bubble.hover();
    const name = await page.locator('.recharts-tooltip-wrapper p.font-semibold').textContent();
    await bubble.click();
    await expect(page).toHaveURL(/\/pipeline\/[^/?]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name ?? '');
  });

  test('a funnel bar lists the active projects it counted, not the killed one beside them', async ({ page }) => {
    await page.goto('/pipeline?stage=business-case');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(await column(page, 'Status')).toContain('Killed');

    await page.goto('/dashboard');
    const funnel = page.getByRole('figure', { name: /^\d+ Active, Most in / });
    await expect(funnel.locator('.recharts-bar-rectangle').first()).toBeVisible();
    const i = (await funnel.locator('.recharts-yAxis-tick-labels text').allTextContents()).indexOf('Business Case');
    const counted = Number((await funnel.locator('.recharts-label-list text').allTextContents())[i]);
    await funnel.locator('.recharts-bar-rectangle').nth(i).click();
    await expect(page).toHaveURL(/\/pipeline\?stage=business-case&/);
    await expect(page.locator('tbody tr')).toHaveCount(counted);
    expect(new Set(await column(page, 'Stage'))).toEqual(new Set(['Business Case']));
    expect(await column(page, 'Status')).not.toContain('Killed');
  });

  test('the sidebar Pipeline link drops a filter a chart link seeded', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    const all = await page.locator('tbody tr').count();
    await page.goto('/pipeline?stage=development');
    await expect(page.locator('tbody tr')).not.toHaveCount(all);
    await page.getByRole('navigation').getByRole('link', { name: 'Pipeline', exact: true }).click();
    await expect(page).toHaveURL(/\/pipeline$/);
    await expect(page.locator('tbody tr')).toHaveCount(all);
  });

  test("the bar carries the dashboard's type chip", async ({ page }) => {
    await page.goto('/dashboard');
    const chip = page.getByRole('group', { name: 'Filter by innovation type' }).getByRole('button', { name: 'Incremental' });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const funnel = page.getByRole('figure', { name: /^\d+ Active, Most in / });
    const bars = funnel.locator('.recharts-bar-rectangle');
    await expect(bars.first()).toBeVisible();
    const counts = (await funnel.locator('.recharts-label-list text').allTextContents()).map(Number);
    const busiest = counts.indexOf(Math.max(...counts));
    const stage = (await funnel.locator('.recharts-yAxis-tick-labels text').allTextContents())[busiest] ?? '';
    await bars.nth(busiest).click();
    await expect(page).toHaveURL(/\/pipeline\?stage=[a-z-]+&type=incremental&/);
    await expect(page.locator('tbody tr')).toHaveCount(Math.max(...counts));
    expect(new Set(await column(page, 'Stage'))).toEqual(new Set([stage]));
    expect(new Set(await column(page, 'Innovation Type'))).toEqual(new Set(['Incremental']));
  });

  test('the leading Innovation Mix bar lists the active projects it counted', async ({ page }) => {
    await page.goto('/dashboard');
    const mix = page.getByRole('figure', { name: / Leads: \d+ of \d+ Projects$/ });
    await expect(mix.locator('.recharts-bar-rectangle').first()).toBeVisible();
    const [, type = '', counted = ''] = (await mix.locator('h3').textContent())?.match(/^(.+) Leads: (\d+) of/) ?? [];
    const i = (await mix.locator('.recharts-yAxis-tick-labels text').allTextContents()).indexOf(type);
    await mix.locator('.recharts-bar-rectangle').nth(i).click();
    await expect(page).toHaveURL(new RegExp(`/pipeline\\?type=${type.toLowerCase()}&`));
    await expect(page.locator('tbody tr')).toHaveCount(Number(counted));
    expect(new Set(await column(page, 'Innovation Type'))).toEqual(new Set([type]));
  });

  test('Clear filters drops a seeded query, so a refresh or Back and Forward show every project', async ({ page }) => {
    await page.goto('/pipeline');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    const all = await page.locator('tbody tr').count();
    // Arrive by a chart click, as a user does: Next keeps that page in the history entry.
    await openDevelopmentBar(page);
    await expect(page.locator('tbody tr')).not.toHaveCount(all);
    await page.getByRole('button', { name: /^Clear \(\d+\)$/ }).click();
    await expect(page.locator('tbody tr')).toHaveCount(all);
    await expect(page).toHaveURL(/\/pipeline$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.goForward();
    await expect(page).toHaveURL(/\/pipeline$/);
    await expect(page.locator('tbody tr')).toHaveCount(all);
    await page.reload();
    await expect(page.locator('tbody tr')).toHaveCount(all);
  });

  test('Clear filters after a chart link keeps the Page view', async ({ page }) => {
    await openDevelopmentBar(page);
    const pageView = page.getByRole('button', { name: 'Portfolio on a Page view' });
    await pageView.click();
    await expect(pageView).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /^Clear \(\d+\)$/ }).click();
    await expect(page).toHaveURL(/\/pipeline$/);
    await expect(page.getByRole('button', { name: /^Clear \(\d+\)$/ })).toHaveCount(0);
    await expect(pageView).toHaveAttribute('aria-pressed', 'true');
  });

  test('a stage the pipeline does not know is ignored', async ({ page }) => {
    await page.goto('/pipeline?stage=nonsense&type=incremental');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(new Set(await column(page, 'Innovation Type'))).toEqual(new Set(['Incremental']));
  });

  test('the map has one name on the dashboard and on /portfolio', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.getByRole('heading', { name: 'Portfolio Map' })).toBeVisible();
    await expect(page.getByText('Risk-Return Bubble Chart')).toHaveCount(0);
  });
});

test.describe('Scenario charts', () => {
  test('innovation balance titles the leading type and opens as a table', async ({ page }) => {
    await page.goto('/scenarios');
    const balance = page.getByRole('figure', { name: /Leads: \d+ of \d+ Projects$|Tie at \d+ Projects? Each$/ });
    await expect(balance).toBeVisible();
    await balance.getByRole('button', { name: 'Table' }).click();
    await expect(balance.getByRole('columnheader', { name: 'Share' })).toBeVisible();
  });
});

// Chart text must stay inside its figure (text in a scroll region is reachable by
// scrolling), and the page must not scroll sideways.
test.describe('Charts on narrow screens', () => {
  const CASES = [
    { route: '/dashboard', width: 375 },
    { route: '/portfolio', width: 375 },
    { route: '/portfolio', width: 768 },
    { route: '/pipeline/proj-robo-picker/prism', width: 375, radar: true },
  ];
  for (const { route, width, radar } of CASES) {
    test(`${route} at ${width}px`, async ({ page }) => {
      if (route.includes('proj-robo-picker')) await loadCooperCaseStudies(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      if (radar) await page.getByRole('button', { name: 'Criteria Radar' }).click();
      // Every figure has drawn its text (charts render after they measure).
      await expect(async () => {
        const waiting = await page.evaluate(
          () => [...document.querySelectorAll('figure')].filter((f) => !f.querySelector('svg text')).length,
        );
        expect(waiting).toBe(0);
      }).toPass();
      await page.waitForLoadState('networkidle');

      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('figure')].flatMap((figure) => {
          const box = figure.getBoundingClientRect();
          return [...figure.querySelectorAll('svg text')]
            .filter((t) => !t.closest('[role="region"]'))
            .filter((t) => {
              const r = t.getBoundingClientRect();
              return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1);
            })
            .map((t) => t.textContent);
        }),
      );
      expect(outside).toEqual([]);
    });
  }
});

// U-27: the portfolio page on a phone.
test.describe('Portfolio page on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('the roadmap opens on today, with a narrow label column', async ({ page }) => {
    await page.goto('/portfolio');
    const region = page.getByRole('region', { name: 'Product roadmap' });
    await expect(region).toBeVisible();
    await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    const today = region.locator('svg text', { hasText: /^Today$/ });
    const inView = await today.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const frame = el.closest('[role="region"]')!.getBoundingClientRect();
      return box.left >= frame.left && box.right <= frame.right;
    });
    expect(inView).toBe(true);
    // Labels are cut to fit 112 px; each keeps its full name in a <title>.
    const label = region.locator('svg g > text').first();
    expect(await label.evaluate((el) => el.getBoundingClientRect().width)).toBeLessThanOrEqual(100);
    await expect(region.locator('svg g > text > title').first()).not.toBeEmpty(); // a cut name keeps it in full
  });

  test('the first bucket row names its value as the actual share', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.locator('svg text', { hasText: /^\d+% actual$/ })).toHaveCount(1);
  });
});
