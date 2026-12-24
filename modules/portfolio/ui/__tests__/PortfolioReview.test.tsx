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
import { DEMO_SETS } from '@/composition/demo/demo-sets';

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
      objectives: [],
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
      '—', 'Project none', '1', 'Active', '—', '$400K', '—',
    ]);
  });

  it('links each ranked name to its project, and says a project with nothing left to pay for is fully paid', () => {
    const paid = project('paid', 'active', 900_000);
    useStore.setState({ prismProjects: [...PROJECTS, { ...paid, gateNumber: 3, financials: { ...paid.financials, resourcesRemaining: 0 } }] });
    render(<PortfolioReview />);
    expect(screen.getByRole('link', { name: 'Project high' })).toHaveAttribute('href', '/pipeline/high');
    const first = within(screen.getByRole('table')).getAllByRole('row')[1]!;
    expect(within(first).getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', 'Project paid', '3', 'Active', '$900K', '$0', 'Fully paid']);
    expect(screen.getByText(/A fully paid project has no cost ahead, so it ranks first\./)).toBeInTheDocument();
  });

  it('asks the app shell for the whole width of the screen', () => {
    render(<PortfolioReview />);
    expect(screen.getByRole('article')).toHaveAttribute('data-wide');
  });

  it('sets only the number columns in tabular figures, so names keep their hyphens tight', () => {
    render(<PortfolioReview />);
    const [row] = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    const tabular = within(row!).getAllByRole('cell').map((c) => c.closest('.tabular-nums') !== null);
    // #, Project, Gate, Status, ECV, Remaining, PI
    expect(tabular).toEqual([true, false, false, false, true, true, true]);
  });

  it('spaces every ranking column after the name, so values never run together (A-19)', () => {
    render(<PortfolioReview />);
    const table = screen.getByRole('table');
    const [header, row] = within(table).getAllByRole('row');
    for (const cells of [within(header!).getAllByRole('columnheader'), within(row!).getAllByRole('cell')]) {
      // #, Project, then Gate, Status, ECV, Remaining, PI
      expect(cells.map((c) => c.classList.contains('pl-3'))).toEqual([false, false, true, true, true, true, true]);
    }
  });

  it('writes a negative ECV and PI with a true minus sign, which tabular figures keep tight (A-23)', () => {
    render(<PortfolioReview />);
    const hold = screen.getByRole('cell', { name: 'Project hold' }).closest('tr')!;
    const cells = within(hold).getAllByRole('cell').map((c) => c.textContent);
    expect(cells[4]).toBe('\u2212$100K');
    expect(cells[6]).toBe('\u22120.25');
  });

  it('says an AI-adoption project has no ECV by design, not "yet" (A-25)', () => {
    const tool: PrismProject = { ...project('tool', 'active', null), trackType: 'ai-adoption', processVariant: 'rapid' };
    useStore.setState({ prismProjects: [...PROJECTS, tool] });
    render(<PortfolioReview />);
    const row = screen.getByRole('cell', { name: 'Project tool' }).closest('tr')!;
    expect(within(row).getAllByRole('cell')[4]).toHaveTextContent('Not computed for AI-adoption projects');
    expect(screen.getByText(/listed last\. \* Not computed for AI-adoption projects\.$/)).toBeInTheDocument();
    expect(screen.queryByText(/no ECV yet/)).toBeNull();
  });

  it('says so when nothing is active', () => {
    useStore.setState({ prismProjects: [project('done', 'completed', 1, 1)] });
    render(<PortfolioReview />);
    expect(screen.getByText('No active projects.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('lists every key result of the demo under the coverage card, with its range, current value and progress (S-08)', async () => {
    const materials = DEMO_SETS.find((set) => set.id === 'materials')!;
    useStore.setState({ prismProjects: materials.projects, objectives: materials.objectives });
    const { container } = render(<PortfolioReview />);

    const table = screen.getByRole('region', { name: 'Key results table' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(8);
    expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Objective',
      'Key result',
      'Baseline → Target',
      'Current',
      'Progress',
    ]);
    for (const row of rows) expect(row.lastElementChild?.textContent).toMatch(/^(\d+%|No target|Not measured|Target equals baseline)$/);
    expect(screen.getByRole('region', { name: 'Key Results' }).compareDocumentPosition(screen.getByRole('region', { name: 'OKR Coverage' })) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<PortfolioReview />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
