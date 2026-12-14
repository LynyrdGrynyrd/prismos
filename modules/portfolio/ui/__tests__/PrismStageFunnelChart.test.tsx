import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';

const projects = [
  { id: '1', name: 'P1', status: 'active', stage: 'discovery' },
  { id: '2', name: 'P2', status: 'active', stage: 'discovery' },
  { id: '3', name: 'P3', status: 'active', stage: 'development' },
  { id: '4', name: 'P4', status: 'killed', stage: 'scoping' },
];

import { PrismStageFunnelChart } from '../PrismStageFunnelChart';

function fills() {
  const list = screen.getByRole('list', { name: '3 Active, Most in Discovery' });
  return Object.fromEntries(
    within(list)
      .getAllByRole('listitem')
      .map((li) => [li.querySelector('span')?.textContent, li.querySelector<HTMLElement>('[aria-hidden="true"]')?.style.background]),
  );
}

describe('PrismStageFunnelChart', () => {
  it('titles the chart with the active count and the busiest stage', () => {
    render(<PrismStageFunnelChart projects={projects as never} />);

    // 3 active (killed excluded), most in Discovery
    expect(screen.getByRole('heading', { name: '3 Active, Most in Discovery' })).toBeInTheDocument();
  });

  it('names the chart surface after its title (U-08)', () => {
    render(<PrismStageFunnelChart projects={projects as never} />);

    expect(screen.getByRole('list', { name: '3 Active, Most in Discovery' })).toBeInTheDocument();
  });

  it('shows only its title when no project is active (U-12)', () => {
    render(<PrismStageFunnelChart projects={[projects[3]] as never} />);

    expect(screen.getByRole('heading', { name: 'No Active Projects' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Table' })).not.toBeInTheDocument();
  });

  it('puts a single project in its stage, not "most" in it (A-38)', () => {
    render(<PrismStageFunnelChart projects={projects.slice(2) as never} />);
    expect(screen.getByRole('heading', { name: '1 Active, in Development' })).toBeInTheDocument();
  });

  it('says "one each" when every stage with a project holds one, not "most" (A-38)', () => {
    const spread = [
      { id: 'a', name: 'A', status: 'active', stage: 'discovery' },
      { id: 'b', name: 'B', status: 'active', stage: 'development' },
    ];
    render(<PrismStageFunnelChart projects={spread as never} />);
    expect(screen.getByRole('heading', { name: '2 Active, One Each in Discovery and Development' })).toBeInTheDocument();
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

  it('prints every stage and its count, a zero included', () => {
    render(<PrismStageFunnelChart projects={projects as never} />);

    const rows = within(screen.getByRole('list', { name: '3 Active, Most in Discovery' })).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Discovery2',
      'Scoping0',
      'Business Case0',
      'Development1',
      'Testing0',
      'Launch0',
      'Post-Launch0',
    ]);
  });

  it('links each bar to the pipeline at that stage, with the type chip and the active statuses', () => {
    const typed = projects.map((p) => ({ ...p, innovationType: 'incremental' }));
    render(<PrismStageFunnelChart projects={typed as never} filterType="Incremental" />);

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(7);
    const query = new URL(links[0]?.getAttribute('href') ?? '', 'http://x').searchParams;
    expect(query.get('stage')).toBe('discovery');
    expect(query.get('type')).toBe('incremental');
    expect(query.getAll('status')).toEqual(['active', 'on-hold', 'red-flag']);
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

  it('has no axe violations', async () => {
    const { container } = render(<PrismStageFunnelChart projects={projects as never} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
