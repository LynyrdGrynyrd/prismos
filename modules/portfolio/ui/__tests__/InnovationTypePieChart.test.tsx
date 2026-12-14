import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';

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

  it('says one type has every project instead of saying it leads (A-38)', () => {
    render(<InnovationTypePieChart projects={projects.slice(0, 2) as never} />);
    expect(screen.getByRole('heading', { name: 'All 2 Projects Are Incremental' })).toBeInTheDocument();
  });

  it('says what the one project is instead of "1 of 1 Projects" (A-38)', () => {
    render(<InnovationTypePieChart projects={projects.slice(2) as never} />);
    expect(screen.getByRole('heading', { name: 'The One Project Is Adjacent' })).toBeInTheDocument();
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

  it('prints each share at its bar and links the bar to the active projects of that type', () => {
    render(<InnovationTypePieChart projects={projects as never} />);

    const list = screen.getByRole('list', { name: 'Incremental Leads: 2 of 3 Projects' });
    const links = within(list).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Incremental67%', 'Adjacent33%']);
    const query = new URL(links[0]?.getAttribute('href') ?? '', 'http://x').searchParams;
    expect(query.get('type')).toBe('incremental');
    expect(query.getAll('status')).toEqual(['active', 'on-hold', 'red-flag']);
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

  it('has no axe violations', async () => {
    const { container } = render(<InnovationTypePieChart projects={projects as never} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
