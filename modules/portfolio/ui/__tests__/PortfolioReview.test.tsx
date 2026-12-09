import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject, PrismProjectStatus } from '@/modules/projects/model';

// The Recharts figures have their own tests; jsdom cannot measure them.
vi.mock('@/modules/strategy/ui/StrategicBucketsChart', () => ({ StrategicBucketsChart: () => null }));
vi.mock('../EndMarketEcvChart', () => ({ EndMarketEcvChart: () => null }));

import { PortfolioReview } from '../PortfolioReview';
import { applyPatch } from '@/shared/lib/patch';

function project(id: string, status: PrismProjectStatus, ecv: number | null, pi?: number): PrismProject {
  const base = makeProject({ gate: ecv === null ? 1 : 3, name: `Project ${id}` });
  return { ...base, id, status, financials: applyPatch({ ...base.financials, ecv, resourcesRemaining: 400_000 }, { productivityIndex: pi }) };
}

const PROJECTS = [
  project('low', 'active', 200_000, 0.5),
  project('none', 'active', null),
  project('high', 'red-flag', 1_000_000, 2.5),
  project('hold', 'on-hold', -100_000, -0.25),
  project('done', 'completed', 3_000_000, 7.5),
  project('dead', 'killed', 500_000, 1.25),
];

const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;

describe('PortfolioReview', () => {
  beforeEach(() => {
    useStore.setState({
      prismProjects: PROJECTS,
      prismPortfolio: null,
      portfolioSettings: { ...useStore.getState().portfolioSettings, okrs: [] },
    });
  });

  it('counts active projects only', () => {
    render(<PortfolioReview />);
    expect(value('Active projects')).toBe('4');
    expect(value('Pipeline ECV')).toBe('$1.1M');
    expect(value('Red flags')).toBe('1');
    expect(value('On hold')).toBe('1');
  });

  it('ranks active projects by PI, those without one last', () => {
    render(<PortfolioReview />);
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[1]?.textContent)).toEqual([
      'Project high',
      'Project low',
      'Project hold',
      'Project none',
    ]);
    expect(within(rows[0]!).getAllByRole('cell').map((c) => c.textContent)).toEqual([
      '1', 'Project high', '3', 'Red Flag', '$1.0M', '$400K', '2.50',
    ]);
    expect(within(rows[3]!).getAllByRole('cell').map((c) => c.textContent)).toEqual([
      '4', 'Project none', '1', 'Active', '—', '$400K', '—',
    ]);
  });

  it('sets only the number columns in tabular figures, so names keep their hyphens tight', () => {
    render(<PortfolioReview />);
    const [row] = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    const tabular = within(row!).getAllByRole('cell').map((c) => c.closest('.tabular-nums') !== null);
    // #, Project, Gate, Status, ECV, Remaining, PI
    expect(tabular).toEqual([true, false, false, false, true, true, true]);
  });

  it('says so when nothing is active', () => {
    useStore.setState({ prismProjects: [project('done', 'completed', 1, 1)] });
    render(<PortfolioReview />);
    expect(screen.getByText('No active projects.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<PortfolioReview />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
