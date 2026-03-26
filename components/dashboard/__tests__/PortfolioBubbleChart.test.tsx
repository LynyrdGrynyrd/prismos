import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }));

// Mock recharts
vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'responsive-container' }, children),
    ScatterChart: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'scatter-chart' }, children),
    Scatter: () => null,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    ZAxis: () => null,
    Tooltip: () => null,
    ReferenceLine: () => null,
    LabelList: () => null,
    Customized: () => null,
  };
});

vi.mock('@/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: [
        {
          id: '1', name: 'Alpha', status: 'active', stage: 'development',
          innovationType: 'incremental',
          financials: { ecv: 2000, resourcesRemaining: 500 },
          prismEvaluations: [{ calculations: { totalScore: 75 } }],
        },
        {
          id: '2', name: 'Beta', status: 'active', stage: 'scoping',
          innovationType: 'transformational',
          financials: { ecv: -100, resourcesRemaining: 300 },
          prismEvaluations: [{ calculations: { totalScore: 40 } }],
        },
        {
          id: '3', name: 'Gamma', status: 'killed', stage: 'testing',
          innovationType: 'adjacent',
          financials: { ecv: 1000, resourcesRemaining: 100 },
          prismEvaluations: [{ calculations: { totalScore: 60 } }],
        },
      ],
    }),
}));

import { PortfolioBubbleChart } from '../PortfolioBubbleChart';

describe('PortfolioBubbleChart', () => {
  it('renders headline with active project count', () => {
    render(<PortfolioBubbleChart />);

    // 2 active (killed excluded), 1 above Ps=50 threshold (Alpha score=75)
    expect(screen.getByText('2 Projects — 1 Above Ps=50 Threshold')).toBeInTheDocument();
  });

  it('renders the chart container', () => {
    render(<PortfolioBubbleChart />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });
});
