import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import type { Okr } from '@/modules/strategy/model/objectives';
import { OkrCoverage } from '../OkrCoverage';

const OKRS: Okr[] = [
  { id: 'okr-circular', objective: 'Grow circular-economy sales', keyResults: [] },
  { id: 'okr-health', objective: 'Build a healthcare line', keyResults: [] },
  { id: 'okr-speed', objective: 'Qualify faster', keyResults: [] },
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
    render(<OkrCoverage projects={PROJECTS} okrs={OKRS} />);
    expect(screen.getByRole('heading', { name: '“Qualify faster” Has No Project Behind It' })).toBeInTheDocument();
  });

  it('counts the uncovered OKRs when there are several', () => {
    render(<OkrCoverage projects={[project('a', 1, ['okr-circular'])]} okrs={OKRS} />);
    expect(screen.getByRole('heading', { name: '2 of 3 OKRs Have No Project Behind Them' })).toBeInTheDocument();
  });

  it('says every OKR is covered when it is', () => {
    render(<OkrCoverage projects={[...PROJECTS, project('c', null, ['okr-speed'])]} okrs={OKRS} />);
    expect(screen.getByRole('heading', { name: 'Every OKR Has a Project Behind It' })).toBeInTheDocument();
  });

  it('lists each OKR with its projects and ECV, and labels the gap', () => {
    render(<OkrCoverage projects={PROJECTS} okrs={OKRS} />);
    const items = within(screen.getByRole('list', { name: '“Qualify faster” Has No Project Behind It' })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      'Grow circular-economy sales2 projects · $7.5M',
      'Build a healthcare line1 project · $1.5M',
      'Qualify fasterNo projects',
    ]);
  });

  it('says so when the portfolio has no OKRs', () => {
    render(<OkrCoverage projects={PROJECTS} okrs={[]} />);
    expect(screen.getByText('No OKRs in this portfolio.')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { container } = render(<OkrCoverage projects={PROJECTS} okrs={OKRS} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
