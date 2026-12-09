import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/components/prism/__tests__/fixtures/canvas-fixtures';
import type { InnovationType, PrismProject } from '@/types/prism-project';
import { ScenarioMetrics } from '../ScenarioMetrics';

// Each bar prints its name, count and fill, in order.
vi.mock('recharts', async () => {
  const React = await import('react');
  const pass = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(React.Fragment, null, children);
  return {
    ResponsiveContainer: pass,
    BarChart: ({ data, children }: { data: { name: string; count: number; fill: string }[]; children: React.ReactNode }) =>
      React.createElement('div', null, React.createElement('ol', { 'aria-label': 'bars' },
        data.map((d) => React.createElement('li', { key: d.name, 'data-fill': d.fill }, `${d.name}|${d.count}`))), children),
    Bar: pass,
    Cell: () => null,
    LabelList: () => null,
    Tooltip: () => null,
    XAxis: () => null,
    YAxis: () => null,
  };
});

function withEcv(id: string, ecv: number): PrismProject {
  const project = makeProject({ gate: 3 });
  return { ...project, id, financials: { ...project.financials, ecv } };
}

function ofType(id: string, innovationType: InnovationType): PrismProject {
  return { ...makeProject({ gate: 3 }), id, innovationType };
}

const MIX = [ofType('a', 'radical'), ofType('b', 'incremental'), ofType('c', 'incremental')];

describe('ScenarioMetrics', () => {
  it('writes a negative total ECV with the sign before the dollar and in millions', () => {
    const projects = [withEcv('a', -1_500_000)];
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={projects} />);

    expect(screen.getByText('-$1.5M')).toBeInTheDocument();
  });

  it('titles the innovation balance with the leading type', () => {
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    expect(screen.getByRole('heading', { name: 'Incremental Leads: 2 of 3 Projects' })).toBeInTheDocument();
  });

  it('names a tie', () => {
    render(<ScenarioMetrics includedProjectIds={['a', 'b']} allProjects={MIX} />);
    expect(screen.getByRole('heading', { name: 'Incremental and Radical Tie at 1 Project Each' })).toBeInTheDocument();
  });

  it('keeps the fixed type order and the type ramp', () => {
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    const bars = within(screen.getByRole('list', { name: 'bars' })).getAllByRole('listitem');
    expect(bars.map((b) => b.textContent)).toEqual(['Incremental|2', 'Radical|1']);
    expect(bars.map((b) => b.dataset['fill'])).toEqual(['var(--viz-incremental)', 'var(--viz-radical)']);
  });

  it('shows the counts and shares as a table', async () => {
    const user = userEvent.setup();
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual(['TypeProjectsShare', 'Incremental267%', 'Radical133%']);
  });

  it('has no axe violations', async () => {
    const { container } = render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
