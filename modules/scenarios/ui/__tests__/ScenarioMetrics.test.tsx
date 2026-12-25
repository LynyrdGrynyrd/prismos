import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { InnovationType, PrismProject } from '@/modules/projects/model';
import { useStore } from '@/composition/store';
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
  // The chart loads apart from the page; loaded here, it shows within a test's wait.
  beforeAll(() => import('@/modules/strategy/ui/StrategicBucketsChart'));

  it('writes a negative total ECV with the sign before the dollar and in millions', () => {
    const projects = [withEcv('a', -1_500_000)];
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={projects} />);

    expect(screen.getByText('-$1.5M')).toBeInTheDocument();
  });

  it('leaves a project without an ECV out of the portfolio PI and says so', () => {
    const gate1: PrismProject = { ...makeProject({ gate: 1 }), id: 'g1', financials: { ...makeProject({ gate: 1 }).financials, ecv: null } };
    const priced = [withEcv('a', 300_000), withEcv('b', 100_000)];
    const resources = priced.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'g1']} allProjects={[...priced, gate1]} />);
    const pi = screen.getByText('Portfolio PI').closest('div')!.parentElement!;
    expect(pi).toHaveTextContent((400_000 / resources).toFixed(2));
    expect(screen.getByText(/^Portfolio PI excludes 1 project without an ECV\. /)).toBeInTheDocument();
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
    expect(screen.getByText(/^PI and cost exclude projects counted in person-days: Lab Work\. /)).toBeInTheDocument();
  });

  it('writes a change of one project in the singular', () => {
    const baseline = calculateScenarioResult(MIX, ['a', 'b', 'c']);
    render(<ScenarioMetrics includedProjectIds={['a', 'b']} allProjects={MIX} baseline={baseline} />);
    expect(screen.getByText('-1 project')).toBeInTheDocument();
  });

  it('says how much the cost still ahead changes, next to the budget, as neither good nor bad', () => {
    const projects = [costing('a', 4_000_000), costing('b', 2_500_000)];
    const baseline = calculateScenarioResult(projects, ['a', 'b']);
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={projects} baseline={baseline} budget={5_000_000} />);
    expect(costCard()).toHaveTextContent('-$2.5M');
    expect(costCard()).toHaveTextContent('80% of the $5.0M budget');
    expect(costCard().querySelector('.text-success, .text-destructive')).toBeNull();
  });

  it('shows where the money goes by strategic bucket, not how many projects of each type', async () => {
    const user = userEvent.setup();
    const typed = (id: string, innovationType: InnovationType, resourcesRemaining: number, extra: Partial<PrismProject> = {}) =>
      costing(id, resourcesRemaining, { innovationType, ...extra });
    const projects = [
      typed('a', 'incremental', 1_000_000),
      typed('b', 'adjacent', 1_000_000),
      // On hold today, but the scenario funds it, so its money is in the split.
      typed('c', 'transformational', 8_000_000, { status: 'on-hold' }),
      typed('left-out', 'incremental', 50_000_000),
    ];
    useStore.setState((state) => ({
      portfolioSettings: {
        ...state.portfolioSettings,
        strategicBuckets: (['Incremental', 'Adjacent', 'Transformational'] as const).map((name, i) => ({ ...state.portfolioSettings.strategicBuckets[0]!, id: name, name, targetAllocationPercent: [45, 35, 20][i]! })),
      },
    }));
    render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={projects} />);
    expect(await screen.findByRole('heading', { name: 'Transformational Is 60 Points Over Target' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Table' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent))).toEqual([
      ['Incremental', '45%', '10%'],
      ['Adjacent', '35%', '10%'],
      ['Transformational', '20%', '80%'],
    ]);
  });

  it('says its values assume the work goes ahead now', () => {
    render(<ScenarioMetrics includedProjectIds={['a']} allProjects={MIX} />);
    expect(screen.getByText(/assume the work goes ahead now\. A later launch is worth less/)).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<ScenarioMetrics includedProjectIds={['a', 'b', 'c']} allProjects={MIX} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
