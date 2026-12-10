import { render, screen, within } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import type { PrismProject } from '@/modules/projects/model';

// The dashboard loads its charts with next/dynamic; resolve them for real so the
// test sees what the dashboard passes to each chart.
vi.mock('next/dynamic', async () => {
  const React = await import('react');
  return {
    default: (loader: () => Promise<ComponentType<object>>) => {
      const Lazy = React.lazy(() => loader().then((Component) => ({ default: Component })));
      return (props: object) =>
        React.createElement(React.Suspense, { fallback: null }, React.createElement(Lazy, props));
    },
  };
});
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }));

// Bar charts print one row per bar: its length, name and label.
vi.mock('recharts', async () => {
  const React = await import('react');
  const pass = ({ children }: { children?: ReactNode }) =>
    React.createElement(React.Fragment, null, children);
  return {
    ResponsiveContainer: pass,
    BarChart: ({ data, 'aria-label': label }: { data: { value: number; name: string; label: string }[]; 'aria-label'?: string }) =>
      React.createElement(
        'ul',
        { 'aria-label': label },
        data.map((d) => React.createElement('li', { key: d.label }, `${d.value}|${d.name}|${d.label}`)),
      ),
    ScatterChart: pass,
    Bar: () => null,
    Cell: () => null,
    Customized: () => null,
    LabelList: () => null,
    ReferenceLine: () => null,
    Scatter: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
    ZAxis: () => null,
    useXAxisScale: () => undefined,
    useYAxisScale: () => undefined,
    usePlotArea: () => undefined,
  };
});

let projects: PrismProject[] = DEMO_PROJECTS;
vi.mock('@/composition/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: projects,
      prismIdeas: [],
      prismPortfolio: DEMO_PORTFOLIO,
      portfolioSettings: DEMO_PORTFOLIO.settings,
      tourCompleted: true,
      gateReviews: [],
      isGateReviewsHydrated: true,
      loadGateReviews: () => Promise.resolve(),
    }),
}));

import { PrismDashboard } from '../PrismDashboard';

async function innovationMixBars() {
  // The mix's chart is named after its title ("Incremental Leads: 9 of 14 Projects").
  const list = await screen.findByRole('list', { name: / Leads: \d+ of \d+ Projects$| Tie at \d+ Projects? Each$/ });
  return within(list)
    .getAllByRole('listitem')
    .map((item) => {
      const [value, name, label] = (item.textContent ?? '').split('|');
      return { value: Number(value), name: name ?? '', label: label ?? '' };
    });
}

describe('PrismDashboard Innovation Mix', () => {
  it('labels each bar with the share its length shows', async () => {
    projects = DEMO_PROJECTS;
    render(<PrismDashboard />);

    const bars = await innovationMixBars();
    const total = bars.reduce((sum, bar) => sum + bar.value, 0);
    expect(bars.length).toBeGreaterThan(1);
    for (const bar of bars) {
      expect(bar.label).toBe(`${Math.round((bar.value / total) * 100)}%`);
    }
  });

  it('counts radical projects, which have no strategic bucket', async () => {
    const [first] = DEMO_PROJECTS;
    if (!first) throw new Error('Demo data has no projects');
    projects = [...DEMO_PROJECTS, { ...first, id: 'radical-1', name: 'Radical One', innovationType: 'radical' }];
    render(<PrismDashboard />);

    const bars = await innovationMixBars();
    expect(bars.map((bar) => bar.name)).toContain('Radical');
  });
});
