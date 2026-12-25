import { test, expect, type Page } from '@playwright/test';

import { unnamedTabStops } from './axe';
import { loadCooperCaseStudies } from './demo-data';

// Charts follow AGENTS.md "Charts": a title that states the finding and a table
// with the same numbers. Charts lay out only in a browser, so check them here.
test.describe('Portfolio mix charts', () => {
  test('the portfolio map titles its finding and opens as a table', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/portfolio');
    const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
    await expect(map).toBeVisible();
    await expect(map.locator('svg text', { hasText: /^Bread & Butter$/ })).toHaveCount(1);

    await map.getByRole('button', { name: 'Table' }).click();
    await expect(map.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    await expect(map.getByRole('columnheader', { name: 'Quadrant' })).toBeVisible();
    await expect(map.getByRole('cell', { name: 'Pearl', exact: true }).first()).toBeVisible();
  });

  test('the portfolio map states its reward line, and sets no quadrant on a project with a negative ECV', async ({ page }) => {
    await page.goto('/portfolio');
    const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
    await expect(map.locator('svg text', { hasText: /^Median \$[\d.]+M$/ })).toHaveCount(1);
    await expect(map.locator('svg text', { hasText: /^Strain-Indicating Pigment System · On Hold · Negative ECV$/ })).toHaveCount(1);
    await map.getByRole('button', { name: 'Table' }).click();
    await expect(map.getByRole('row', { name: /^Strain-Indicating/ }).getByRole('cell').nth(1)).toHaveText('Negative ECV');
  });

  test('on a phone every bubble is named, by its label or by number in the key', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/portfolio');
    const map = page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });
    await expect(map.locator('svg a').first()).toBeVisible();
    const names = await map.locator('svg a').evaluateAll((links) => links.map((a) => a.getAttribute('aria-label')?.split(',')[0] ?? ''));
    expect(names.length).toBeGreaterThan(5);
    const written = (await map.locator('svg text').allTextContents()).concat(await map.getByRole('list', { name: 'Names by number' }).locator('li a').allTextContents());
    for (const name of names) expect(written.some((text) => text.startsWith(name)), name).toBe(true);
  });

  test('the newness matrix names every bubble', async ({ page }) => {
    await page.goto('/portfolio');
    const matrix = page.getByRole('figure', { name: /^(No Project Is|\d+ of \d+ Projects (Is|Are)) High Risk by Newness$/ });
    await expect(matrix.getByRole('link')).toHaveCount(8);
    const names = await matrix.getByRole('link').allTextContents();
    for (const name of names) expect(name.length).toBeGreaterThan(5);
  });

  test('the stage funnel names its busiest stage and labels every stage, empty ones too', async ({ page }) => {
    await page.goto('/portfolio');
    const funnel = page.getByRole('figure', { name: /^\d+ Open, / });
    await expect(funnel).toBeVisible();
    // Each row reads as its stage, then its count: "Business Case0".
    await expect(funnel.getByRole('listitem')).toHaveCount(7);
    for (const row of await funnel.getByRole('listitem').allTextContents()) expect(row).toMatch(/^\D+\d+$/);
  });

  // The bar lists are HTML and the map SVG, drawn with the page.
  test('the map, the funnel and the mix draw without Recharts', async ({ page }) => {
    await page.goto('/portfolio');
    for (const name of [/^\d+ Open, /, / Leads: \d+ of \d+ Projects$/]) {
      await expect(page.getByRole('figure', { name }).getByRole('list')).toBeVisible();
    }
    await expect(page.getByRole('group', { name: /Projects? (Is a|Are) Pearls?$/ })).toBeVisible();
    for (const name of [/^\d+ Open, /, / Leads: \d+ of \d+ Projects$/, /Projects? (Is a|Are) Pearls?$/]) {
      await expect(page.getByRole('figure', { name }).locator('.recharts-wrapper')).toHaveCount(0);
    }
  });
});

test.describe('Portfolio charts', () => {
  test('strategic buckets mark each target and name the widest gap', { tag: '@engines' }, async ({ page }) => {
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
    // The plot is one image: a row of bars over a row of tick labels.
    const tickText = histogram.getByRole('img').locator(':scope > div:last-child > span');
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

// Recharts makes each chart a Tab stop (role "application"); it reads as its title, as do
// the HTML bar lists and histogram.
test.describe('Chart names', () => {
  for (const route of ['/portfolio', '/scenarios', '/pipeline/proj-hffr-pa6/prism', '/pipeline/proj-hffr-pa6/financials']) {
    test(`every Tab stop on ${route} has a name, and each chart reads as its title`, async ({ page }) => {
      await page.goto(route);
      if (route.endsWith('/prism')) await page.getByRole('button', { name: 'Criteria Radar' }).click();
      if (route.endsWith('/financials')) {
        await page.getByRole('tab', { name: 'Monte Carlo' }).click();
        await page.getByRole('button', { name: 'Run 10,000 Simulations' }).click();
      }
      await expect(page.locator('figure :is(svg.recharts-surface, svg[role="group"], ul[aria-label], [role="img"])').first()).toBeVisible();
      await page.waitForLoadState('networkidle');

      expect(await unnamedTabStops(page)).toEqual([]);
      // A figure's chart is its Recharts surface, the map's SVG, an HTML histogram or matrix, or else its first
      // labelled list (a bar list, the OKRs); the map's legend and the roadmap's SVG image keep their own names.
      const pairs = await page.locator('figure').evaluateAll((figures) =>
        figures.flatMap((figure) => {
          const chart =
            figure.querySelector('svg.recharts-surface, svg[role="group"], div[role="img"], div[role="group"]') ?? figure.querySelector('ul[aria-label]');
          return chart ? [[chart.getAttribute('aria-label'), figure.querySelector('h3')?.textContent]] : [];
        }),
      );
      expect(pairs.length).toBeGreaterThan(0);
      for (const [label, title] of pairs) expect(label).toBe(title);
    });
  }
});

// A chart click lands where it points.
test.describe('Chart clicks', () => {
  const portfolioMap = (page: Page) => page.getByRole('figure', { name: /Projects? (Is a|Are) Pearls?$/ });

  /** The text in one column of every /pipeline row. */
  async function column(page: Page, header: string) {
    const headers = await page.getByRole('columnheader').allTextContents();
    const i = headers.indexOf(header);
    expect(i, header).toBeGreaterThanOrEqual(0);
    return page.locator('tbody tr').evaluateAll((rows, n) => rows.map((r) => r.children[n]?.textContent?.trim()), i);
  }

  /** Opens /pipeline from the Portfolio page's Development bar, found by its label. */
  async function openDevelopmentBar(page: Page) {
    await page.goto('/portfolio');
    const funnel = page.getByRole('figure', { name: /^\d+ Open, / });
    await funnel.getByRole('link', { name: /^Development\s*\d+$/ }).click();
    await expect(page).toHaveURL(/\/pipeline\?stage=development&/);
  }

  test('the bars wait for a click to fetch the pipeline', async ({ page }) => {
    const fetched: string[] = [];
    page.on('request', (request) => {
      if (/\/pipeline\?(stage|type)=/.test(request.url())) fetched.push(request.url());
    });
    await page.goto('/portfolio');
    await expect(page.getByRole('figure', { name: /^\d+ Open, / }).getByRole('link').first()).toBeVisible();
    // A type chip gives every bar a new href, which Next would prefetch in view.
    await page.getByRole('group', { name: 'Filter by innovation type' }).getByRole('button', { name: 'Incremental' }).click();
    await expect(page.getByRole('figure', { name: /^\d+ Open, / }).getByRole('link').first()).toHaveAttribute('href', /type=incremental/);
    // Absence has no event to wait on; a prefetch starts within a frame of the new href.
    await page.waitForTimeout(1000);
    expect(fetched).toEqual([]);
  });

  test('a Portfolio Map bubble shows its details, then opens its project', async ({ page }) => {
    await page.goto('/portfolio');
    const bubble = portfolioMap(page).locator('svg a').first();
    await bubble.hover();
    const details = portfolioMap(page).getByText(/^PRISM score: /).locator('xpath=..');
    await expect(details).toBeVisible();
    const name = await details.locator('p').first().textContent();
    await bubble.click();
    await expect(page).toHaveURL(/\/pipeline\/[^/?]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name ?? '');
  });

  test('a Portfolio Map bubble opens from the keyboard', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/portfolio');
    const bubble = portfolioMap(page).locator('svg a').first();
    await bubble.focus();
    await expect(portfolioMap(page).getByText(/^PRISM score: /)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/pipeline\/[^/?]+$/);
  });

  test('a funnel bar lists the open projects it counted, not the killed one beside them', { tag: '@engines' }, async ({ page }) => {
    await page.goto('/pipeline?stage=business-case&status=all');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(await column(page, 'Status')).toContain('Killed');

    await page.goto('/portfolio');
    // The chart above the funnel loads after the page; until then a click can meet a page still moving.
    await expect(page.getByRole('figure', { name: / ECV$/ })).toBeVisible();
    const funnel = page.getByRole('figure', { name: /^\d+ Open, / });
    const bar = funnel.getByRole('link', { name: /^Business Case\s*\d+$/ });
    const counted = Number((await bar.textContent())?.match(/\d+$/)?.[0]);
    await bar.click();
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

  test("the bar carries the type chip", async ({ page }) => {
    await page.goto('/portfolio');
    const chip = page.getByRole('group', { name: 'Filter by innovation type' }).getByRole('button', { name: 'Incremental' });
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const funnel = page.getByRole('figure', { name: /^\d+ Open, / });
    const bars = funnel.getByRole('link');
    await expect(bars).toHaveCount(7);
    const rows = (await bars.allTextContents()).map((row) => /^(\D+)(\d+)$/.exec(row) ?? []);
    const counts = rows.map(([, , count]) => Number(count));
    const busiest = counts.indexOf(Math.max(...counts));
    const stage = rows[busiest]?.[1] ?? '';
    await bars.nth(busiest).click();
    await expect(page).toHaveURL(/\/pipeline\?stage=[a-z-]+&type=incremental&/);
    await expect(page.locator('tbody tr')).toHaveCount(Math.max(...counts));
    expect(new Set(await column(page, 'Stage'))).toEqual(new Set([stage]));
    expect(new Set(await column(page, 'Innovation Type'))).toEqual(new Set(['Incremental']));
  });

  test('the leading Innovation Mix bar lists the open projects it counted', async ({ page }) => {
    await page.goto('/portfolio');
    const mix = page.getByRole('figure', { name: / Leads: \d+ of \d+ Projects$/ });
    const [, type = '', counted = ''] = (await mix.locator('h3').textContent())?.match(/^(.+) Leads: (\d+) of/) ?? [];
    await mix.getByRole('link', { name: new RegExp(`^${type}\\s*\\d+$`) }).click();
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
    await expect(page).toHaveURL(/\/portfolio$/);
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
    await expect(page).toHaveURL(/\/pipeline\?view=page$/);
    await expect(page.getByRole('button', { name: /^Clear \(\d+\)$/ })).toHaveCount(0);
    await expect(pageView).toHaveAttribute('aria-pressed', 'true');
  });

  test('a stage the pipeline does not know is ignored', async ({ page }) => {
    await page.goto('/pipeline?stage=nonsense&type=incremental');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    expect(new Set(await column(page, 'Innovation Type'))).toEqual(new Set(['Incremental']));
  });

  test('the map is on Portfolio alone, under one name', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.getByRole('heading', { name: 'Portfolio Map' })).toHaveCount(1);
    await page.goto('/dashboard');
    await expect(page.getByRole('list', { name: 'Projects to review' })).toBeVisible();
    await expect(page.locator('main figure')).toHaveCount(0);
  });
});

test.describe('Scenario charts', () => {
  test('a scenario shows its money by strategic bucket against the targets, and what it changes in the cost', async ({ page }) => {
    await page.goto('/scenarios');
    const buckets = page.getByRole('figure', { name: /Points (Over|Under) Target$|Within 5 Points of Target$/ });
    await expect(buckets).toBeVisible();
    await expect(buckets.getByText('Share of resources remaining, dollars')).toBeVisible();
    // Everything is ticked, the project on hold too, so its money counts.
    await expect(buckets.getByText(/on-hold/)).toHaveCount(0);
    const before = await buckets.getByRole('heading').textContent();

    await page.getByLabel('Budget ($)').fill('5000000');
    await page.getByRole('button', { name: 'Run' }).click();
    await page.getByRole('button', { name: 'Compare to Baseline' }).click();
    await expect(buckets.getByRole('heading')).not.toHaveText(before!);
    const cost = page.getByText('Cost Still Ahead', { exact: true }).locator('xpath=../..');
    await expect(cost).toContainText(/-\$[\d.]+M\d+% of the \$5\.0M budget$/);
    await buckets.getByRole('button', { name: 'Table' }).click();
    await expect(buckets.getByRole('columnheader', { name: 'Gap (points)' })).toBeVisible();
  });
});

// Chart text must stay inside its figure (text in a scroll region is reachable by
// scrolling), and the page must not scroll sideways.
test.describe('Charts on narrow screens', () => {
  const CASES = [
    { route: '/portfolio', width: 375 },
    { route: '/portfolio', width: 768 },
    { route: '/pipeline/proj-robo-picker/prism', width: 375, radar: true },
    { route: '/scenarios', width: 375 },
    { route: '/pipeline/proj-robo-picker/financials', width: 320, monteCarlo: true },
  ];
  for (const { route, width, radar, monteCarlo } of CASES) {
    test(`${route} at ${width}px`, async ({ page }) => {
      if (route.includes('proj-robo-picker')) await loadCooperCaseStudies(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      if (radar) await page.getByRole('button', { name: 'Criteria Radar' }).click();
      if (monteCarlo) {
        await page.getByRole('tab', { name: 'Monte Carlo' }).click();
        await page.getByRole('button', { name: 'Run 10,000 Simulations' }).click();
      }
      // Every figure has drawn its text: a Recharts chart once it has measured, an HTML chart at once.
      await expect(async () => {
        const waiting = await page.evaluate(
          () =>
            [...document.querySelectorAll('figure')].filter((f) =>
              f.querySelector('.recharts-responsive-container') ? !f.querySelector('svg text') : !f.querySelector('svg text, li, div[role="img"]'),
            ).length,
        );
        expect(waiting).toBe(0);
      }).toPass();
      await page.waitForLoadState('networkidle');

      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('figure')].flatMap((figure) => {
          const box = figure.getBoundingClientRect();
          return [...figure.querySelectorAll('svg text, li span, div[role="img"] span')]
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

// The portfolio page on a phone.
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

  test('the review ranking shows the PI it ranks by, and every figure whole', async ({ page }) => {
    await page.goto('/portfolio/review');
    const ranking = page.getByRole('region', { name: 'Ranking table' });
    await expect(ranking.getByRole('columnheader', { name: 'PI' })).toBeInViewport({ ratio: 1 });
    expect(await ranking.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    const first = ranking.getByRole('row', { name: /PCR-Ready Color Concentrate/ });
    await expect(first.getByRole('cell').last()).toHaveText(/^\d+\.\d\d$/);
    await expect(first).toContainText('$450K');
    await expect(first.getByText('Gate 5 · Active')).toBeVisible();
    const results = page.getByRole('region', { name: 'Key results table' });
    expect(await results.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });

  test('the first bucket row names its value as the actual share', async ({ page }) => {
    await page.goto('/portfolio');
    await expect(page.locator('svg text', { hasText: /^\d+% actual$/ })).toHaveCount(1);
  });
});
