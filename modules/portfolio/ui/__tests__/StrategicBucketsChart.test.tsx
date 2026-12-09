import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ portfolioSettings: { strategicBuckets: [{ id: 'b1' }] }, prismProjects: [] }),
}));

// Each bar prints its bucket and fill.
vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    BarChart: ({ data, children }: { data: { name: string; fill: string }[]; children: ReactNode }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(
          'ul',
          { 'aria-label': 'bars' },
          data.map((d) => React.createElement('li', { key: d.name }, `${d.name}|${d.fill}`)),
        ),
        children,
      ),
    Bar: () => null,
    Rectangle: () => null,
    Tooltip: () => null,
    // The x-axis prints its ticks.
    XAxis: ({ ticks }: { ticks?: number[] }) =>
      React.createElement('p', { 'data-testid': 'x-ticks' }, (ticks ?? []).join(',')),
    ReferenceLine: ({ x }: { x: number }) => React.createElement('p', { 'data-testid': 'zero-line' }, String(x)),
    YAxis: () => null,
    useXAxisScale: () => undefined,
  };
});

import { StrategicBucketsChart } from '../StrategicBucketsChart';

const rows = [
  { name: 'Incremental', target: 50, actual: 62, ecv: 6_200_000 },
  { name: 'Adjacent', target: 30, actual: 28, ecv: 2_800_000 },
  { name: 'Transformational', target: 20, actual: 10, ecv: 1_000_000 },
];

describe('StrategicBucketsChart', () => {
  it('titles the chart with the bucket furthest from its target', () => {
    render(<StrategicBucketsChart data={rows} />);

    expect(screen.getByRole('heading', { name: 'Incremental Is 12 Points Over Target' })).toBeInTheDocument();
  });

  it('colors only the bucket the title names', () => {
    render(<StrategicBucketsChart data={rows} />);

    const bars = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(bars).toEqual([
      'Incremental|var(--viz-emphasis)',
      'Adjacent|var(--viz-context)',
      'Transformational|var(--viz-context)',
    ]);
  });

  it('ticks every 25 points from 0%', () => {
    render(<StrategicBucketsChart data={rows} />);

    expect(screen.getByTestId('x-ticks')).toHaveTextContent(/^0,25,50,75,100$/);
    expect(screen.queryByTestId('zero-line')).toBeNull();
  });

  it('extends round ticks below 0% and draws the zero line for a negative share', () => {
    render(<StrategicBucketsChart data={[...rows, { name: 'Radical', target: 5, actual: -4, ecv: -800_000 }]} />);

    expect(screen.getByTestId('x-ticks')).toHaveTextContent(/^-25,0,25,50,75,100$/);
    expect(screen.getByTestId('zero-line')).toHaveTextContent('0');
  });

  it('says so when every bucket is within 5 points', () => {
    const close = rows.map((r) => ({ ...r, actual: r.target + 3 }));
    render(<StrategicBucketsChart data={close} />);

    expect(screen.getByRole('heading', { name: 'Every Bucket Is Within 5 Points of Target' })).toBeInTheDocument();
    const fills = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem').map((li) => li.textContent?.split('|')[1]);
    expect(new Set(fills)).toEqual(new Set(['var(--viz-context)']));
  });

  it('names an under-target bucket', () => {
    const under = [{ name: 'Radical', target: 40, actual: 15, ecv: 1 }, ...rows.slice(1)];
    render(<StrategicBucketsChart data={under} />);

    expect(screen.getByRole('heading', { name: 'Radical Is 25 Points Under Target' })).toBeInTheDocument();
  });

  it('shows target, actual and gap as a table', async () => {
    const user = userEvent.setup();
    render(<StrategicBucketsChart data={rows} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const cells = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) =>
      within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(cells).toEqual([
      ['Incremental', '50%', '62%', '+12'],
      ['Adjacent', '30%', '28%', '-2'],
      ['Transformational', '20%', '10%', '-10'],
    ]);
  });

  it('says what actual measures, and when it falls back to counts', () => {
    const { unmount } = render(<StrategicBucketsChart data={rows} />);
    expect(screen.getByText('Actual is each bucket’s share of pipeline ECV.')).toBeInTheDocument();
    unmount();

    render(<StrategicBucketsChart data={rows.map((r) => ({ ...r, ecv: 0 }))} />);
    expect(screen.getByText('Actual is each bucket’s share of active projects: pipeline ECV totals $0.')).toBeInTheDocument();
  });
});
