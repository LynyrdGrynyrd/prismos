import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));

// Mock recharts
vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'responsive-container' }, children),
    ScatterChart: ({ children }: { children: React.ReactNode }) =>
      React.createElement('svg', { 'data-testid': 'scatter-chart' }, children),
    // Each point draws through the chart's own shape, at the scales below.
    Scatter: ({ data, shape }: { data: { x: number; y: number }[]; shape: (p: object) => React.ReactNode }) =>
      React.createElement('g', null, data.map((d, i) =>
        React.createElement(React.Fragment, { key: i }, shape({ cx: d.x, cy: -d.y, payload: d })))),
    XAxis: () => null,
    YAxis: () => null,
    Tooltip: () => null,
    ReferenceLine: () => null,
    ZIndexLayer: ({ children }: { children: React.ReactNode }) => React.createElement('g', null, children),
    DefaultZIndexes: { label: 2000 },
    // Quadrant labels read the axis scales; identity x, and y flipped as in SVG.
    useXAxisScale: () => (v: number) => v,
    useYAxisScale: () => (v: number) => -v,
    usePlotArea: () => ({ x: 10, y: 20, width: 500, height: 300 }),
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
  it('counts Pearls by Ps and ECV, not by PRISM score', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    // Alpha and Beta are plotted; only Alpha has Ps >= 50% and positive ECV.
    expect(screen.getByRole('heading', { name: '1 of 2 Projects Is a Pearl' })).toBeInTheDocument();
  });

  it('keeps active bubbles gray and colors flagged ones', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    const bubbleFills = [...screen.getByTestId('scatter-chart').querySelectorAll('circle')].map((b) => b.getAttribute('fill'));
    expect(bubbleFills).toEqual(['var(--viz-context)', 'var(--viz-critical)']);
    expect(screen.getByText('Red Flag')).toBeInTheDocument();
  });

  it('names the status beside an on-hold or red-flag bubble, not beside an active one', () => {
    const held = projects.map((p) => (p.id === '2' ? { ...p, status: 'on-hold' } : p));
    render(<PortfolioBubbleChart projects={held as never} />);

    // Beta sits at (45, 100) in the mocked plot (10..510 by 20..320), room to its right.
    expect(screen.getByText('Beta · On Hold')).toBeInTheDocument();
    expect(screen.queryByText(/Alpha ·/)).not.toBeInTheDocument();
  });

  it('shows each legend status as a badge with its icon', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    const items = within(screen.getByRole('list', { name: 'Status' })).getAllByRole('listitem');
    for (const item of items) expect(item.querySelector('svg.lucide')).not.toBeNull();
  });

  it('lists each plotted project with its quadrant in the table', async () => {
    const user = userEvent.setup();
    render(<PortfolioBubbleChart projects={projects as never} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').map((r) =>
      within(r).queryAllByRole('cell').map((c) => c.textContent));
    expect(rows.slice(1)).toEqual([
      ['Alpha', 'Pearl', '70%', '$2K', '$500', 'Active'],
      ['Beta', 'White Elephant', '45%', '-$100', '$300', 'Active'],
    ]);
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
    // Labels sit just inside the plot's top and bottom edges (y 20 to 320),
    // clear of the ECV 0 line, and the left pair starts at the plot's left edge.
    expect(pearls.y).toBe(34);
    expect(bread.y).toBe(314);
    expect(oysters.x).toBe(18);
  });

  it('names the projects it leaves off and carries the Ps disclaimer', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted/)).toBeInTheDocument();
    expect(screen.getByText(/Ps approximation based on published validation data \(Cooper, 2025\)/)).toBeInTheDocument();
  });

  it('lists only the statuses it plots', () => {
    const flagged = projects.map((p) => (p.id === '2' ? { ...p, status: 'red-flag' } : p));
    render(<PortfolioBubbleChart projects={flagged as never} />);

    const legend = within(screen.getByRole('list', { name: 'Status' }));
    expect(legend.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Active', 'Red Flag']);
  });

  it('drops the legend when every bubble has the same status', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.queryByRole('list', { name: 'Status' })).not.toBeInTheDocument();
  });

  it('shows only its title and notes when nothing can be plotted (U-12)', () => {
    render(<PortfolioBubbleChart projects={[projects[3]] as never} />);

    expect(screen.getByRole('heading', { name: 'No Scored Projects to Map' })).toBeInTheDocument();
    expect(screen.getByText(/1 active project without a PRISM score or ECV is not plotted/)).toBeInTheDocument();
    expect(document.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Table|Export PNG)$/ })).not.toBeInTheDocument();
  });

  it('renders the chart container', () => {
    render(<PortfolioBubbleChart projects={projects as never} />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
  });
});
