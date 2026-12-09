import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/' }));

// Each bar prints its stage and fill, in order.
vi.mock('recharts', () => {
  const React = require('react');
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) =>
      React.createElement('div', { 'data-testid': 'responsive-container' }, children),
    BarChart: ({ children, data }: { children: ReactNode; data: { label: string }[] }) =>
      React.createElement(
        'div',
        null,
        React.createElement('ul', { 'aria-label': 'bars' },
          data.map((d) => React.createElement('li', { key: d.label }, d.label))),
        children,
      ),
    Bar: ({ children }: { children: ReactNode }) => React.createElement('div', { 'data-testid': 'bar' }, children),
    Cell: ({ fill }: { fill: string }) => React.createElement('i', { 'data-testid': 'cell', 'data-fill': fill }),
    XAxis: () => null,
    YAxis: () => null,
    LabelList: () => null,
  };
});

const projects = [
  { id: '1', name: 'P1', status: 'active', stage: 'discovery' },
  { id: '2', name: 'P2', status: 'active', stage: 'discovery' },
  { id: '3', name: 'P3', status: 'active', stage: 'development' },
  { id: '4', name: 'P4', status: 'killed', stage: 'scoping' },
];

// Import after mocks
import { PrismStageFunnelChart } from '../PrismStageFunnelChart';

function fills() {
  const stages = within(screen.getByRole('list', { name: 'bars' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);
  const cellFills = screen.getAllByTestId('cell').map((c) => c.getAttribute('data-fill'));
  return Object.fromEntries(stages.map((s, i) => [s, cellFills[i]]));
}

describe('PrismStageFunnelChart', () => {
  it('titles the chart with the active count and the busiest stage', () => {
    render(<PrismStageFunnelChart projects={projects as never} />);

    // 3 active (killed excluded), most in Discovery
    expect(screen.getByRole('heading', { name: '3 Active, Most in Discovery' })).toBeInTheDocument();
  });

  it('names every stage tied for the most projects', () => {
    const tied = [...projects, { id: '5', name: 'P5', status: 'active', stage: 'development' }];
    render(<PrismStageFunnelChart projects={tied as never} />);

    expect(screen.getByRole('heading', { name: '4 Active, Most in Discovery and Development' })).toBeInTheDocument();
  });

  it('colors the stage the title names and leaves the rest gray', () => {
    render(<PrismStageFunnelChart projects={projects as never} />);

    const byStage = fills();
    expect(byStage['Discovery']).toBe('var(--viz-emphasis)');
    expect(byStage['Development']).toBe('var(--viz-context)');
    expect(byStage['Scoping']).toBe('var(--viz-context)');
  });

  it('shows the same counts as a table', async () => {
    const user = userEvent.setup();
    render(<PrismStageFunnelChart projects={projects as never} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').map((r) => r.textContent);
    expect(rows[0]).toBe('StageProjects');
    expect(rows).toContain('Discovery2');
    expect(rows).toContain('Scoping0');
  });

  it('says so when nothing is active', () => {
    render(<PrismStageFunnelChart projects={[]} />);

    expect(screen.getByRole('heading', { name: 'No Active Projects' })).toBeInTheDocument();
  });
});
