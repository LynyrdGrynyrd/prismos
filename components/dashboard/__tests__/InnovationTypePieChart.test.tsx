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
    BarChart: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'bar-chart' }, children),
    Bar: () => null,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    LabelList: () => null,
    Tooltip: () => null,
  };
});

vi.mock('@/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: [
        { id: '1', status: 'active', innovationType: 'incremental', financials: { ecv: 1000 } },
        { id: '2', status: 'active', innovationType: 'incremental', financials: { ecv: 2000 } },
        { id: '3', status: 'active', innovationType: 'adjacent', financials: { ecv: 500 } },
      ],
      prismPortfolio: null,
    }),
}));

import { InnovationTypePieChart } from '../InnovationTypePieChart';

describe('InnovationTypePieChart', () => {
  it('renders headline with project count', () => {
    render(<InnovationTypePieChart />);

    expect(screen.getByText('3 Projects Across 2 Types')).toBeInTheDocument();
  });

  it('renders the chart container', () => {
    render(<InnovationTypePieChart />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });
});
