import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import type { MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';

import { MonteCarloHistogram } from '../MonteCarloHistogram';

const NOTES = 'What the runs vary.';

/** The chart is one image named by its title: a row of bars over a row of tick labels. */
function plot(title: string) {
  const [area, axis] = [...screen.getByRole('img', { name: title }).children];
  return {
    fills: [...(area?.firstElementChild?.children ?? [])].map((bar) => (bar as HTMLElement).style.background),
    ticks: [...(axis?.children ?? [])].map((tick) => tick.textContent),
  };
}

function result(overrides: Partial<MonteCarloResult> = {}): MonteCarloResult {
  return {
    iterations: 1000,
    p10: -50_000,
    p50: 150_000,
    p90: 400_000,
    mean: 160_000,
    stdDev: 120_000,
    probabilityPositive: 0.75,
    histogram: [
      { binStart: -200_000, binEnd: -100_000, count: 100 },
      { binStart: -100_000, binEnd: 0, count: 150 },
      { binStart: 0, binEnd: 100_000, count: 300 },
      { binStart: 100_000, binEnd: 200_000, count: 450 },
    ],
    ...overrides,
  } as MonteCarloResult;
}

describe('MonteCarloHistogram', () => {
  it('titles the chart with the share of runs that end positive', () => {
    render(<MonteCarloHistogram result={result()} notes={NOTES} />);
    expect(screen.getByRole('heading', { name: 'ECV Is Positive in 75% of 1,000 Runs' })).toBeInTheDocument();
  });

  it('describes the chart by its notes', () => {
    render(<MonteCarloHistogram result={result()} notes={NOTES} />);
    expect(screen.getByRole('figure')).toHaveAccessibleDescription(NOTES);
  });

  it('says every run when there is no downside', () => {
    render(<MonteCarloHistogram result={result({ probabilityPositive: 1 })} notes={NOTES} />);
    expect(screen.getByRole('heading', { name: 'ECV Is Positive in All 1,000 Runs' })).toBeInTheDocument();
  });

  it('colors the positive bins and leaves the rest gray', () => {
    render(<MonteCarloHistogram result={result()} notes={NOTES} />);
    expect(plot('ECV Is Positive in 75% of 1,000 Runs').fills).toEqual(['var(--viz-context)', 'var(--viz-context)', 'var(--viz-emphasis)', 'var(--viz-emphasis)']);
  });

  it('shows each bin and its runs as a table', async () => {
    const user = userEvent.setup();
    render(<MonteCarloHistogram result={result()} notes={NOTES} />);
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) =>
      within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(rows).toEqual([
      ['-$200K to -$100K', '100'],
      ['-$100K to $0', '150'],
      ['$0 to $100K', '300'],
      ['$100K to $200K', '450'],
    ]);
  });

  it('puts the axis ticks on round dollar amounts inside the range', () => {
    render(
      <MonteCarloHistogram
        notes={NOTES}
        result={result({
          histogram: [
            { binStart: 242_200, binEnd: 1_421_100, count: 400 },
            { binStart: 1_421_100, binEnd: 2_600_000, count: 600 },
          ],
        })}
      />,
    );
    expect(plot('ECV Is Positive in 75% of 1,000 Runs').ticks).toEqual(['$500K', '$1M', '$1.5M', '$2M', '$2.5M']);
  });

  it('never steps finer than the label can print, so no two ticks read the same', () => {
    render(
      <MonteCarloHistogram
        notes={NOTES}
        result={result({
          histogram: [
            { binStart: 1_000_000, binEnd: 1_100_000, count: 500 },
            { binStart: 1_100_000, binEnd: 1_200_000, count: 500 },
          ],
        })}
      />,
    );
    expect(plot('ECV Is Positive in 75% of 1,000 Runs').ticks).toEqual(['$1M', '$1.1M', '$1.2M']);
  });

  it('has no axe violations', async () => {
    const { container } = render(<MonteCarloHistogram result={result()} notes={NOTES} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
