import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Mock recharts
vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'responsive-container' }, children),
    PieChart: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'pie-chart' }, children),
    Pie: () => null,
    Cell: () => null,
    Label: () => null,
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
