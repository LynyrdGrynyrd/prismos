import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));
vi.mock('next-themes', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }));

// Mock recharts to avoid SVG rendering in jsdom
vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'responsive-container' }, children),
    BarChart: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'bar-chart' }, children),
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    LabelList: () => null,
  };
});

vi.mock('@/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: [
        { id: '1', name: 'P1', status: 'active', stage: 'discovery' },
        { id: '2', name: 'P2', status: 'active', stage: 'discovery' },
        { id: '3', name: 'P3', status: 'active', stage: 'development' },
        { id: '4', name: 'P4', status: 'killed', stage: 'scoping' },
      ],
    }),
}));

// Import after mocks
import { PrismStageFunnelChart } from '../PrismStageFunnelChart';

describe('PrismStageFunnelChart', () => {
  it('renders headline with active project count', () => {
    render(<PrismStageFunnelChart />);

    // 3 active (killed excluded), most in Discovery
    expect(screen.getByText('3 Active — Most in Discovery')).toBeInTheDocument();
  });

  it('renders the chart container', () => {
    render(<PrismStageFunnelChart />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });
});
