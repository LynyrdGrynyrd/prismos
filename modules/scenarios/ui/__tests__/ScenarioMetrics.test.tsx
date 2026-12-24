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

  const costCard = () => screen.getByText('Cost Still Ahead').closest('div')!.parentElement!;
  const costing = (id: string, resourcesRemaining: number, extra: Partial<PrismProject> = {}): PrismProject => {
    const project = withEcv(id, 100_000);
    return { ...project, ...extra, financials: { ...project.financials, resourcesRemaining } };
  };

  it('reads the cost against the budget that was entered, whatever the rest of the portfolio costs', () => {
    const projects = [costing('a', 4_700_000), costing('left-out', 9_000_000), costing('dead', 50_000_000, { status: 'killed' })];
    const { rerender } = render(<ScenarioMetrics includedProjectIds={['a', 'dead']} allProjects={projects} budget={5_000_000} />);
    expect(costCard()).toHaveTextContent('$4.7M');
    expect(costCard()).toHaveTextContent('94% of the $5.0M budget');
    rerender(<ScenarioMetrics includedProjectIds={['a']} allProjects={projects} />);
    expect(costCard()).not.toHaveTextContent(/budget|%/);
  });

  it('warns in words when the selection costs more than the budget', () => {
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={[costing('a', 6_000_000)]} budget={5_000_000} />);
    expect(costCard()).toHaveTextContent('$1.0M over the $5.0M budget');
    expect(costCard()).toHaveTextContent('Needs attention');
  });

  it('names the projects counted in person-days, which the cost and the PI leave out', () => {
    const days = costing('a', 1_000);
    const lab = { ...days, name: 'Lab Work', financials: { ...days.financials, resourcesRemainingUnit: 'person-days' as const } };
    // One killed since the scenario was saved counts in nothing, so no note names it.
    const projects = [lab, costing('b', 2_000_000), { ...lab, id: 'c', name: 'Stopped Work', status: 'killed' as const }];
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={projects} />);
    expect(costCard()).toHaveTextContent('$2.0M');
    expect(screen.getByText('PI and cost exclude projects counted in person-days: Lab Work.')).toBeInTheDocument();
  });

  it('gives the innovation shares as whole percents that add to 100', async () => {
    const user = userEvent.setup();
    const eight = ['incremental', 'incremental', 'adjacent', 'adjacent', 'adjacent', 'adjacent', 'transformational', 'radical'] as const;
    const projects = eight.map((type, i) => ofType(`p${i}`, type));
    render(<ScenarioMetrics includedProjectIds={projects.map((p) => p.id)} allProjects={projects} />);
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const shares = within(screen.getByRole('table')).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').at(-1)?.textContent);
    expect(shares).toEqual(['25%', '50%', '13%', '12%']);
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
