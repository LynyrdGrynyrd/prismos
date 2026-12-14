import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { InnovationType, PrismProject } from '@/modules/projects/model';
import { ScenarioMetrics } from '../ScenarioMetrics';
import { calculateScenarioResult } from '@/modules/scenarios/model/scenario-engine';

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

  it('leaves an AI-adoption project out of the balance and says so (S-12)', () => {
    const tool: PrismProject = { ...ofType('ai', 'radical'), trackType: 'ai-adoption', processVariant: 'rapid' };
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c', 'ai']} allProjects={[...MIX, tool]} />);
    expect(screen.getByRole('heading', { name: 'Incremental Leads: 2 of 3 Projects' })).toBeInTheDocument();
    expect(screen.getByText('Excludes 1 AI-adoption project.')).toBeInTheDocument();
  });

  it('leaves a project without an ECV out of the portfolio PI and says so (A-15)', () => {
    const gate1: PrismProject = { ...makeProject({ gate: 1 }), id: 'g1', financials: { ...makeProject({ gate: 1 }).financials, ecv: null } };
    const priced = [withEcv('a', 300_000), withEcv('b', 100_000)];
    const resources = priced.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'g1']} allProjects={[...priced, gate1]} />);
    const pi = screen.getByText('Portfolio PI').closest('div')!.parentElement!;
    expect(pi).toHaveTextContent((400_000 / resources).toFixed(2));
    expect(screen.getByText('Portfolio PI excludes 1 project without an ECV.')).toBeInTheDocument();
  });

  it('shows no resource utilization when no active project has resources to use (A-31)', () => {
    render(<ScenarioMetrics includedProjectIds={[]} allProjects={[]} />);
    const card = screen.getByText('Resource Utilization').closest('div')!.parentElement!;
    expect(card).toHaveTextContent('—');
    expect(card).not.toHaveTextContent('0%');
  });

  it('says one type has every project instead of saying it leads (A-38)', () => {
    render(<ScenarioMetrics includedProjectIds={['b', 'c']} allProjects={MIX} />);
    expect(screen.getByRole('heading', { name: 'All 2 Projects Are Incremental' })).toBeInTheDocument();
  });

  it('writes a change of one project in the singular (A-38)', () => {
    const baseline = calculateScenarioResult(MIX, ['a', 'b', 'c']);
    render(<ScenarioMetrics includedProjectIds={['a', 'b']} allProjects={MIX} baseline={baseline} />);
    expect(screen.getByText('-1 project')).toBeInTheDocument();
  });

  it('names a tie', () => {
    render(<ScenarioMetrics includedProjectIds={['a', 'b']} allProjects={MIX} />);
    expect(screen.getByRole('heading', { name: 'Incremental and Radical Tie at 1 Project Each' })).toBeInTheDocument();
  });

  it('keeps the fixed type order and the type ramp', () => {
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    const bars = within(screen.getByRole('list', { name: /^Incremental Leads/ })).getAllByRole('listitem');
    expect(bars.map((b) => b.textContent)).toEqual(['Incremental2', 'Radical1']);
    expect(bars.map((b) => b.querySelector<HTMLElement>('[aria-hidden="true"]')?.style.background)).toEqual([
      'var(--viz-incremental)',
      'var(--viz-radical)',
    ]);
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
