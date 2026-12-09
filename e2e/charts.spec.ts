import { test, expect } from '@playwright/test';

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
    await expect(buckets.getByText('Actual is each bucket’s share of pipeline ECV.')).toBeVisible();
  });
});

test.describe('Project charts', () => {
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
