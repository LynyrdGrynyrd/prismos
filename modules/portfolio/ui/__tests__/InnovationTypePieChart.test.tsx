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

const projects = [
  { id: '1', status: 'active', innovationType: 'incremental', financials: { ecv: 1000 } },
  { id: '2', status: 'active', innovationType: 'incremental', financials: { ecv: 2000 } },
  { id: '3', status: 'active', innovationType: 'adjacent', financials: { ecv: 500 } },
];

import { InnovationTypePieChart } from '../InnovationTypePieChart';

describe('InnovationTypePieChart', () => {
  it('titles the chart with the largest type and its count', () => {
    render(<InnovationTypePieChart projects={projects as never} />);

    expect(screen.getByRole('heading', { name: 'Incremental Leads: 2 of 3 Projects' })).toBeInTheDocument();
  });

  it('names a tie instead of picking one type', () => {
    const tied = [...projects, { id: '4', status: 'active', innovationType: 'adjacent', financials: { ecv: 1 } }];
    render(<InnovationTypePieChart projects={tied as never} />);

    expect(screen.getByRole('heading', { name: 'Incremental and Adjacent Tie at 2 Projects Each' })).toBeInTheDocument();
  });

  it('lists a three-way tie as a sentence', () => {
    const tied = [
      ...projects.slice(0, 1),
      { id: '3', status: 'active', innovationType: 'adjacent', financials: { ecv: 1 } },
      { id: '4', status: 'active', innovationType: 'radical', financials: { ecv: 1 } },
    ];
    render(<InnovationTypePieChart projects={tied as never} />);

    expect(screen.getByRole('heading', { name: 'Incremental, Adjacent, and Radical Tie at 1 Project Each' })).toBeInTheDocument();
  });

  it('shows count and share per type as a table', async () => {
    const user = userEvent.setup();
    render(<InnovationTypePieChart projects={projects as never} />);

    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').map((r) => r.textContent);
    expect(rows).toEqual(['TypeProjectsShare', 'Incremental267%', 'Adjacent133%']);
  });

  it('says so when nothing is active', () => {
    render(<InnovationTypePieChart projects={[]} />);

    expect(screen.getByRole('heading', { name: 'No Active Projects by Type' })).toBeInTheDocument();
  });
});
