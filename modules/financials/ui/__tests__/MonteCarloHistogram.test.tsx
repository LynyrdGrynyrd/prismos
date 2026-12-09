import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { MonteCarloResult } from '@/modules/financials/model/monte-carlo-schema';

// Each bin prints its midpoint and fill, in order.
vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    BarChart: ({ data, children }: { data: { binMid: number }[]; children: ReactNode }) =>
      React.createElement('div', null, React.createElement('ol', { 'aria-label': 'bins' },
        data.map((d) => React.createElement('li', { key: d.binMid }, d.binMid))), children),
    Bar: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    Cell: ({ fill }: { fill: string }) => React.createElement('i', { 'data-testid': 'cell', 'data-fill': fill }),
    ReferenceLine: () => null,
    Tooltip: () => null,
    XAxis: ({ ticks }: { ticks: number[] }) =>
      React.createElement('ol', { 'aria-label': 'ticks' }, ticks.map((t) => React.createElement('li', { key: t }, t))),
    YAxis: () => null,
  };
});

import { MonteCarloHistogram } from '../MonteCarloHistogram';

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
    render(<MonteCarloHistogram result={result()} />);
    expect(screen.getByRole('heading', { name: 'ECV Is Positive in 75% of 1,000 Runs' })).toBeInTheDocument();
  });

  it('says every run when there is no downside', () => {
    render(<MonteCarloHistogram result={result({ probabilityPositive: 1 })} />);
    expect(screen.getByRole('heading', { name: 'ECV Is Positive in All 1,000 Runs' })).toBeInTheDocument();
  });

  it('colors the positive bins and leaves the rest gray', () => {
    render(<MonteCarloHistogram result={result()} />);
    const fills = screen.getAllByTestId('cell').map((c) => c.getAttribute('data-fill'));
    expect(fills).toEqual(['var(--viz-context)', 'var(--viz-context)', 'var(--viz-emphasis)', 'var(--viz-emphasis)']);
  });

  it('shows each bin and its runs as a table', async () => {
    const user = userEvent.setup();
    render(<MonteCarloHistogram result={result()} />);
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
        result={result({
          histogram: [
            { binStart: 242_200, binEnd: 1_421_100, count: 400 },
            { binStart: 1_421_100, binEnd: 2_600_000, count: 600 },
          ],
        })}
      />,
    );
    const ticks = within(screen.getByRole('list', { name: 'ticks' })).getAllByRole('listitem').map((t) => t.textContent);
    expect(ticks).toEqual(['500000', '1000000', '1500000', '2000000', '2500000']);
  });

  it('never steps finer than the label can print, so no two ticks read the same', () => {
    render(
      <MonteCarloHistogram
        result={result({
          histogram: [
            { binStart: 1_000_000, binEnd: 1_100_000, count: 500 },
            { binStart: 1_100_000, binEnd: 1_200_000, count: 500 },
          ],
        })}
      />,
    );
    const ticks = within(screen.getByRole('list', { name: 'ticks' })).getAllByRole('listitem').map((t) => t.textContent);
    expect(ticks).toEqual(['1000000', '1100000', '1200000']);
  });
});
