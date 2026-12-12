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

import { axe } from 'vitest-axe';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import type { StrategicBucket } from '@/modules/strategy/model';
import { placeBucketLabel, StrategicBucketsChart } from '../StrategicBucketsChart';

function project(
  id: string,
  innovationType: PrismProject['innovationType'],
  resources: number,
  {
    status = 'active',
    unit = 'dollars',
    ecv = 1_000_000,
  }: { status?: PrismProject['status']; unit?: PrismProject['financials']['resourcesRemainingUnit']; ecv?: number } = {},
): PrismProject {
  const base = makeProject({ gate: 3 });
  return {
    ...base,
    id,
    innovationType,
    status,
    financials: { ...base.financials, ecv, resourcesRemaining: resources, resourcesRemainingUnit: unit },
  };
}

function bucket(name: string, target: number): StrategicBucket {
  return { id: name.toLowerCase(), name, targetAllocationPercent: target };
}

const BUCKETS = [bucket('Incremental', 50), bucket('Adjacent', 30), bucket('Transformational', 20)];
// 62 / 28 / 10 of $10M remaining. Adjacent's ECV is negative, which once made its share -20%.
const PROJECTS = [
  project('i1', 'incremental', 6_200_000, { ecv: 5_000_000 }),
  project('a1', 'adjacent', 2_800_000, { ecv: -1_000_000 }),
  project('t1', 'transformational', 1_000_000),
];

describe('StrategicBucketsChart', () => {
  it('points to the Strategy page when there are no buckets (S-06)', () => {
    render(<StrategicBucketsChart projects={[]} buckets={[]} />);
    expect(screen.getByRole('link', { name: 'Strategy page' })).toHaveAttribute('href', '/strategy');
  });

  it('titles the chart with the bucket furthest from its target', () => {
    render(<StrategicBucketsChart projects={PROJECTS} buckets={BUCKETS} />);

    expect(screen.getByRole('heading', { name: 'Incremental Is 12 Points Over Target' })).toBeInTheDocument();
  });

  it('colors only the bucket the title names', () => {
    render(<StrategicBucketsChart projects={PROJECTS} buckets={BUCKETS} />);

    const bars = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(bars).toEqual([
      'Incremental|var(--viz-emphasis)',
      'Adjacent|var(--viz-context)',
      'Transformational|var(--viz-context)',
    ]);
  });

  it('ticks every 25 points from 0% to 100%, never below 0, though one ECV is negative', () => {
    render(<StrategicBucketsChart projects={PROJECTS} buckets={BUCKETS} />);

    expect(screen.getByTestId('x-ticks')).toHaveTextContent(/^0,25,50,75,100$/);
    expect(screen.queryByTestId('zero-line')).toBeNull();
  });

  it('says so when every bucket is within 5 points', () => {
    const close = [project('i1', 'incremental', 52), project('a1', 'adjacent', 29), project('t1', 'transformational', 19)];
    render(<StrategicBucketsChart projects={close} buckets={BUCKETS} />);

    expect(screen.getByRole('heading', { name: 'Every Bucket Is Within 5 Points of Target' })).toBeInTheDocument();
    const fills = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem').map((li) => li.textContent?.split('|')[1]);
    expect(new Set(fills)).toEqual(new Set(['var(--viz-context)']));
  });

  it('names an under-target bucket', () => {
    const under = [project('i1', 'incremental', 15), project('a1', 'adjacent', 50), project('t1', 'transformational', 35)];
    render(<StrategicBucketsChart projects={under} buckets={[bucket('Incremental', 40), ...BUCKETS.slice(1)]} />);

    expect(screen.getByRole('heading', { name: 'Incremental Is 25 Points Under Target' })).toBeInTheDocument();
  });

  it('shows target, actual, gap and resources remaining as a table', async () => {
    const user = userEvent.setup();
    render(<StrategicBucketsChart projects={PROJECTS} buckets={BUCKETS} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const cells = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((r) =>
      within(r).getAllByRole('cell').map((c) => c.textContent));
    expect(cells).toEqual([
      ['Incremental', '50%', '62%', '+12', '$6.2M'],
      ['Adjacent', '30%', '28%', '-2', '$2.8M'],
      ['Transformational', '20%', '10%', '-10', '$1.0M'],
    ]);
  });

  it('names the basis and lists only the exclusions that apply', async () => {
    const { container } = render(
      <StrategicBucketsChart
        projects={[
          ...PROJECTS,
          project('h1', 'adjacent', 900_000, { status: 'on-hold' }),
          project('p1', 'adjacent', 40, { unit: 'person-days' }),
          project('p2', 'incremental', 60, { unit: 'person-days' }),
          project('r1', 'radical', 500_000),
        ]}
        buckets={BUCKETS}
      />,
    );

    expect(screen.getByText('Share of resources remaining, dollars')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Excludes 1 on-hold project. Excludes 2 projects counted in person-days. Excludes 1 project whose innovation type has no bucket.',
      ),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('adds no note when nothing is excluded', () => {
    render(<StrategicBucketsChart projects={PROJECTS} buckets={BUCKETS} />);

    expect(screen.queryByText(/^Excludes/)).toBeNull();
    expect(screen.queryByText(/pipeline ECV/)).toBeNull();
  });

  it('draws nothing when no active project has resources remaining', async () => {
    const { container } = render(<StrategicBucketsChart projects={[]} buckets={BUCKETS} />);

    expect(screen.getByRole('heading', { name: 'No Active Project Has Resources Remaining' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'bars' })).toBeNull();
    expect(container.querySelector('svg.recharts-surface')).toBeNull();
    expect(screen.queryByText(/^Share of resources remaining/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('placeBucketLabel (U-27)', () => {
  it('puts the label 12 px past a target tick that sits just past the bar', () => {
    expect(placeBucketLabel({ barEnd: 100, tickX: 110, actual: 38, first: false, limit: 500 })).toEqual({ x: 122, text: '38%' });
  });

  it('puts the label 6 px past the bar when the tick is far right or inside the bar', () => {
    expect(placeBucketLabel({ barEnd: 100, tickX: 200, actual: 38, first: false, limit: 500 }).x).toBe(106);
    expect(placeBucketLabel({ barEnd: 100, tickX: 60, actual: 38, first: false, limit: 500 }).x).toBe(106);
  });

  it('names the first row as the actual share', () => {
    expect(placeBucketLabel({ barEnd: 100, tickX: 300, actual: 38, first: true, limit: 500 }).text).toBe('38% actual');
  });

  it('drops "actual" when the long label would run past the chart', () => {
    expect(placeBucketLabel({ barEnd: 300, tickX: 300, actual: 100, first: true, limit: 348 })).toEqual({ x: 312, text: '100%' });
  });
});
