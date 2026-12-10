import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { EndMarket, PrismProject } from '@/modules/projects/model';

// Each bar prints its market, ECV and fill; the x-axis prints its ticks.
vi.mock('recharts', async () => {
  const React = await import('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => React.createElement('div', null, children),
    BarChart: ({ data, children }: { data: { name: string; ecv: number; fill: string }[]; children: ReactNode }) =>
      React.createElement(
        React.Fragment,
        null,
        React.createElement(
          'ul',
          { 'aria-label': 'bars' },
          data.map((d) => React.createElement('li', { key: d.name }, `${d.name}|${d.ecv}|${d.fill}`)),
        ),
        children,
      ),
    Bar: () => null,
    Rectangle: () => null,
    Tooltip: () => null,
    XAxis: ({ ticks }: { ticks?: number[] }) =>
      React.createElement('p', { 'data-testid': 'x-ticks' }, (ticks ?? []).join(',')),
    ReferenceLine: ({ x }: { x: number }) => React.createElement('p', { 'data-testid': 'zero-line' }, String(x)),
    YAxis: () => null,
    useXAxisScale: () => undefined,
    usePlotArea: () => undefined,
  };
});

import { EndMarketEcvChart } from '../EndMarketEcvChart';
import { applyPatch } from '@/shared/lib/patch';

function project(id: string, ecv: number | null, endMarkets?: EndMarket[]): PrismProject {
  const base = makeProject({ gate: 3 });
  return applyPatch({ ...base, id, financials: { ...base.financials, ecv } }, { endMarkets });
}

const PROJECTS = [
  project('a', 6_000_000, ['packaging', 'consumer']),
  project('b', 2_000_000, ['electrical-electronics']),
  project('c', 1_000_000, ['consumer']),
];

const bars = () =>
  within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem').map((li) => li.textContent);

describe('EndMarketEcvChart', () => {
  it('names the leading market and colors only its bar', () => {
    render(<EndMarketEcvChart projects={PROJECTS} />);

    expect(screen.getByRole('heading', { name: 'Consumer Leads With $4.0M of $9.0M ECV' })).toBeInTheDocument();
    expect(bars()).toEqual([
      'Consumer|4000000|var(--viz-emphasis)',
      'Packaging|3000000|var(--viz-context)',
      'Electrical & Electronics|2000000|var(--viz-context)',
    ]);
  });

  it('uses round dollar ticks from zero', () => {
    render(<EndMarketEcvChart projects={PROJECTS} />);
    expect(screen.getByTestId('x-ticks')).toHaveTextContent('0,1000000,2000000,3000000,4000000');
    expect(screen.queryByTestId('zero-line')).toBeNull();
  });

  it('extends the axis below zero, with a zero line, for a market with negative ECV', () => {
    render(<EndMarketEcvChart projects={[...PROJECTS, project('d', -900_000, ['industrial'])]} />);
    expect(screen.getByTestId('x-ticks')).toHaveTextContent('-2000000,0,2000000,4000000');
    expect(screen.getByTestId('zero-line')).toHaveTextContent('0');
  });

  it('states the split and counts the projects it leaves out', () => {
    render(<EndMarketEcvChart projects={[...PROJECTS, project('gate1', null, ['energy']), project('untagged', 500)]} />);
    expect(
      screen.getByText(
        'Active projects with an ECV. A project’s ECV is split evenly across its end markets. 2 active projects without an ECV or an end market are not counted.',
      ),
    ).toBeInTheDocument();
  });

  it('lists each market with its projects and ECV in the table', async () => {
    const user = userEvent.setup();
    render(<EndMarketEcvChart projects={PROJECTS} />);
    await user.click(screen.getByRole('button', { name: /table/i }));

    const rows = within(screen.getByRole('table')).getAllByRole('row').map((r) => r.textContent);
    expect(rows).toEqual(['End marketProjectsECV', 'Consumer2$4.0M', 'Packaging1$3.0M', 'Electrical & Electronics1$2.0M']);
  });

  it('shows only its title when no active project has both an end market and an ECV', () => {
    render(<EndMarketEcvChart projects={[project('gate1', null, ['energy'])]} />);
    expect(screen.getByRole('figure', { name: 'No Active Project Has Both an End Market and an ECV' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('svg.recharts-surface')).toBeNull();
  });
});
