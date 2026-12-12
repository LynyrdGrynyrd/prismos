import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import { makeObjective } from '@/composition/testing/fixtures/objectives';
import { OkrCoverage } from '../OkrCoverage';

const OKRS = [
  makeObjective('okr-circular', 'Grow circular-economy sales', 0),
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
  it('names the OKR with no project behind it', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: '“Qualify faster” Has No Project Behind It' })).toBeInTheDocument();
  });

  it('counts the uncovered OKRs when there are several', () => {
    render(<OkrCoverage projects={[project('a', 1, ['okr-circular'])]} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: '2 of 3 OKRs Have No Project Behind Them' })).toBeInTheDocument();
  });

  it('says every OKR is covered when it is', () => {
    render(<OkrCoverage projects={[...PROJECTS, project('c', null, ['okr-speed'])]} objectives={OKRS} />);
    expect(screen.getByRole('heading', { name: 'Every OKR Has a Project Behind It' })).toBeInTheDocument();
  });

  it('lists each OKR with its projects and ECV, and labels the gap', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    const items = within(screen.getByRole('list', { name: '“Qualify faster” Has No Project Behind It' })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Grow circular-economy sales2 projects · $7.5M',
      'Build a healthcare line1 project · $1.5M',
      'Qualify fasterNo projects',
    ]);
  });

  it('says so when the portfolio has no OKRs', () => {
    render(<OkrCoverage projects={PROJECTS} objectives={[]} />);
    expect(screen.getByText('No OKRs in this portfolio.')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<OkrCoverage projects={PROJECTS} objectives={OKRS} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
