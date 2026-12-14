import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { OkrCoverage } from '../OkrCoverage';

const kr = (id: string, baseline: number | null, target: number | null, current: number | null) => ({
  id,
  title: id,
  unit: '%',
  baseline,
  target,
  current,
  dueDate: null,
});

const OKRS = [
  // Progress 0.62 and 0.29: the mean 0.455 shows 45%, rounded down as the strategy page does.
  makeObjective('okr-circular', 'Grow circular-economy sales', 0, { keyResults: [kr('kr-a', 0, 100, 62), kr('kr-b', 0, 100, 29)] }),
  makeObjective('okr-health', 'Build a healthcare line', 1),
  makeObjective('okr-speed', 'Qualify faster', 2),
];

function project(id: string, ecv: number | null, okrIds: string[]): PrismProject {
  const base = makeProject({ gate: 3 });
  return { ...base, id, okrIds, financials: { ...base.financials, ecv } };
}

const PROJECTS = [
  project('a', 6_000_000, ['okr-circular']),
  project('b', 1_500_000, ['okr-circular', 'okr-health']),
];

describe('OkrCoverage', () => {
  it('names the objective with no project behind it', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: '“Qualify faster” Has No Project Behind It' })).toBeInTheDocument();
  });

  it('counts the uncovered objectives when there are several', () => {
    render(<OkrCoverage projects={[project('a', 1, ['okr-circular'])]} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: '2 of 3 Objectives Have No Project Behind Them' })).toBeInTheDocument();
  });

  it('says every objective is covered when it is', () => {
    render(<OkrCoverage projects={[...PROJECTS, project('c', null, ['okr-speed'])]} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: 'Every Objective Has a Project Behind It' })).toBeInTheDocument();
  });

  it('lists each objective with its projects, ECV and progress, links it to the strategy page, and labels the gap (S-08)', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    const list = screen.getByRole('list', { name: '“Qualify faster” Has No Project Behind It' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Grow circular-economy sales2 projects · $7.5M45% progress',
      'Build a healthcare line1 project · $1.5MNo key results',
      'Qualify fasterNo projectsNo key results',
    ]);
    const link = within(list).getByRole('link', { name: 'Grow circular-economy sales' });
    expect(link).toHaveAttribute('href', '/strategy#objective-okr-circular');
    expect(link).toHaveClass('underline');
  });

  it('draws every bar on one shared track, so bar length follows the project count (A-02)', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    const list = screen.getByRole('list', { name: '“Qualify faster” Has No Project Behind It' });
    // Each bar is a cell of the list's one grid, not a flex child that shrinks beside its label.
    const bars = [...list.querySelectorAll<HTMLElement>('li > span[aria-hidden="true"]')];
    expect(bars.map((bar) => bar.style.width)).toEqual(['100%', '50%']);
    for (const li of within(list).getAllByRole('listitem')) expect(li).toHaveClass('grid-cols-subgrid');
    // One line per objective from 42rem, so the review pack's 7.5in page keeps its rows short (A-24).
    expect(list).toHaveClass('@2xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto]');
  });

  it('says how many key results are measured when not all are, and Not measured when none is', () => {
    const partial = makeObjective('okr-p', 'Partly measured', 0, { keyResults: [kr('k1', 0, 10, 10), kr('k2', 0, 10, null), kr('k3', null, 10, 4)] });
    const none = makeObjective('okr-n', 'Unmeasured', 1, { keyResults: [kr('k4', 0, 10, null)] });
    render(<OkrCoverage projects={[]} objectives={[partial, none]} />);
    expect(screen.getByRole('link', { name: 'Partly measured' }).closest('li')).toHaveTextContent(/100% progress \(1 of 3 measured\)$/);
    expect(screen.getByRole('link', { name: 'Unmeasured' }).closest('li')).toHaveTextContent(/Not measured$/);
  });

  it('counts a project that serves an objective through a key result alone (S-07 rule)', () => {
    const throughKr = { ...project('c', 2_000_000, []), keyResultIds: ['kr-a'] };
    render(<OkrCoverage projects={[throughKr]} objectives={OKRS} />);
    const row = screen.getByRole('link', { name: 'Grow circular-economy sales' }).closest('li')!;
    expect(row).toHaveTextContent('1 project · $2.0M');
  });

  it('puts Objective, Projects, ECV and Progress in its table', async () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    await userEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Objective', 'Projects', 'ECV', 'Progress']);
    expect(screen.getByRole('row', { name: /Grow circular-economy sales/ })).toHaveTextContent('45%');
  });

  it('says so in its frame when there are no objectives, with a link to add them that does not print', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={[]} />);
    expect(screen.getByRole('heading', { name: 'No Objectives Yet' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Add objectives' });
    expect(link).toHaveAttribute('href', '/strategy');
    expect(link).toHaveClass('print:hidden');
  });

  it('has no axe violations', async () => {
    const { container } = render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
