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
      React.createElement('svg', { 'data-testid': 'scatter-chart' }, children),
    Scatter: () => null,
    Cell: () => null,
    XAxis: () => null,
    YAxis: () => null,
    ZAxis: () => null,
    Tooltip: () => null,
    ReferenceLine: () => null,
    LabelList: () => null,
    // Quadrant labels read the axis scales; identity x, and y flipped as in SVG.
    useXAxisScale: () => (v: number) => v,
    useYAxisScale: () => (v: number) => -v,
  };
});

function evaluation(totalScore: number, ps: number) {
  return [{ calculations: { totalScore, ps } }];
}

const projects = [
  {
    id: '1', name: 'Alpha', status: 'active', stage: 'development',
    innovationType: 'incremental',
    financials: { ecv: 2000, resourcesRemaining: 500 },
    prismEvaluations: evaluation(75, 70),
  },
  {
    // PRISM score above 50 but Ps below 50%, like Robo-Picker (score 50, Ps 35%).
    id: '2', name: 'Beta', status: 'active', stage: 'scoping',
    innovationType: 'transformational',
    financials: { ecv: -100, resourcesRemaining: 300 },
    prismEvaluations: evaluation(60, 45),
  },
  {
    id: '3', name: 'Gamma', status: 'killed', stage: 'testing',
    innovationType: 'adjacent',
    financials: { ecv: 1000, resourcesRemaining: 100 },
    prismEvaluations: evaluation(80, 72),
  },
  {
    id: '4', name: 'Delta', status: 'on-hold', stage: 'scoping',
    innovationType: 'adjacent',
    financials: { ecv: 800, resourcesRemaining: 100 },
    prismEvaluations: [],
  },
];

import { PortfolioBubbleChart } from '../PortfolioBubbleChart';

function textAt(label: string) {
  const node = screen.getByText(label);
  return { x: Number(node.getAttribute('x')), y: Number(node.getAttribute('y')) };
}

describe('PortfolioBubbleChart', () => {
  it('counts projects by Ps, not by PRISM score', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    // Alpha and Beta are plotted; only Alpha has Ps >= 50%.
    expect(screen.getByText('2 Projects — 1 at Ps ≥ 50%')).toBeInTheDocument();
  });

  it("places Cooper's quadrants by probability (x) and reward (y)", () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    const pearls = textAt('Pearls');
    const oysters = textAt('Oysters');
    const bread = textAt('Bread & Butter');
    const elephants = textAt('White Elephants');
    // High probability is right of the 50% line; high reward is at the top.
    expect(pearls.x).toBeGreaterThan(50);
    expect(bread.x).toBeGreaterThan(50);
    expect(oysters.x).toBeLessThan(50);
    expect(elephants.x).toBeLessThan(50);
    expect(oysters.y).toBe(pearls.y);
    expect(bread.y).toBe(elephants.y);
    expect(pearls.y).toBeLessThan(bread.y);
  });

  it('names the projects it leaves off and carries the Ps disclaimer', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted/)).toBeInTheDocument();
    expect(screen.getByText(/Ps approximation based on published validation data \(Cooper, 2025\)/)).toBeInTheDocument();
  });

  it('lists only the statuses it plots', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.queryByText('Killed')).not.toBeInTheDocument();
    expect(screen.queryByText('Completed')).not.toBeInTheDocument();
  });

  it('renders the chart container', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });
});
