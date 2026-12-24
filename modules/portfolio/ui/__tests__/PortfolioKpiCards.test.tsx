import { fireEvent, render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { detectGridlock, type GridlockResult } from '@/modules/portfolio/model/gridlock';
import { AttentionKpiCards, MixKpiCards } from '../PortfolioKpiCards';

const WITHIN_CAPACITY = detectGridlock([], 10);
const OVER_CAPACITY: GridlockResult = { activeCount: 13, threshold: 10, isGridlocked: true, severity: 'critical', message: '' };

const project = (id: string, status: string, ps: number, ecv: number | null) => ({
  id,
  name: `Project ${id}`,
  status,
  innovationType: 'incremental',
  financials: { ecv, resourcesRemaining: 100_000, resourcesRemainingUnit: 'dollars' },
  prismEvaluations: [{ calculations: { ps, totalScore: 60 } }],
});
const PROJECTS = [project('1', 'active', 72, 500_000), project('2', 'red-flag', 30, 100_000), project('3', 'on-hold', 60, null)];
const IDEAS = [
  { id: 'i1', status: 'submitted' },
  { id: 'i2', status: 'under-review' },
  { id: 'i3', status: 'promoted' },
];
const kpis = generatePortfolioKpis(PROJECTS as never, IDEAS as never);
const NO_KPIS = generatePortfolioKpis([], []);

const tile = (title: string) => screen.getByText(title).closest('.border-l-4') as HTMLElement;

describe('AttentionKpiCards', () => {
  it('counts what waits for someone, each tile a link to where it is decided', () => {
    render(<AttentionKpiCards kpis={kpis} gridlock={WITHIN_CAPACITY} />);
    const links = screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]);
    expect(links).toEqual([
      ['Open Projects3', '/pipeline?status=active&status=on-hold&status=red-flag'],
      ['Red Flags1', '/pipeline?status=red-flag'],
      ['On Hold1', '/pipeline?status=on-hold'],
      ['Pending Ideas2', '/ideas'],
    ]);
  });

  it('stays neutral until the portfolio is over capacity, then says so in words', () => {
    const { rerender } = render(<AttentionKpiCards kpis={kpis} gridlock={WITHIN_CAPACITY} />);
    expect(tile('Open Projects')).toHaveClass('border-l-muted-foreground/40');
    expect(screen.queryByText(/over capacity/i)).not.toBeInTheDocument();

    rerender(<AttentionKpiCards kpis={kpis} gridlock={OVER_CAPACITY} />);
    expect(tile('Open Projects')).toHaveClass('border-l-destructive');
    expect(tile('Open Projects')).toHaveTextContent('Over capacity: 13/10 portfolio-wide');
  });
});

describe('MixKpiCards', () => {
  it('shows each number with what it rests on', () => {
    render(<MixKpiCards kpis={kpis} />);
    expect(tile('Total Pipeline Value')).toHaveTextContent('$600K2 of 3 open projects have an ECV');
    // The mean of 72, 30 and 60.
    expect(tile('Average Ps (PRISM estimate)')).toHaveTextContent('54%3 scored projects.');
    // "High risk" is the newness matrix's word on this page: the tile names its own measure.
    expect(tile('Ps Under 40%')).toHaveTextContent('1Of 3 scored projects');
    expect(screen.queryByText(/high risk/i)).toBeNull();
  });

  it('shows a dash for Average Ps when no project has one', () => {
    render(<MixKpiCards kpis={NO_KPIS} />);
    expect(within(tile('Average Ps (PRISM estimate)')).getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('cites the exact Ps disclaimer and the 2026 gap on the Average Ps tile', async () => {
    render(<MixKpiCards kpis={kpis} />);
    fireEvent.focus(within(tile('Average Ps (PRISM estimate)')).getByRole('button', { name: 'Show 3 sources' }));
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed.');
    expect(tooltip).toHaveTextContent('Ps 80% at 71.26 and 87% at 74.88, 15-18 points above the 2025 table');
    expect(tooltip).toHaveTextContent(/chance of success, technical and commercial/);
  });

  it('says what Total Pipeline Value measures in its sources popover', async () => {
    render(<MixKpiCards kpis={kpis} />);
    fireEvent.focus(within(tile('Total Pipeline Value')).getByRole('button', { name: /^Show \d+ sources?$/ }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/expected commercial value \(ECV\)/);
  });

  it('has no axe violations, with either set of tiles', async () => {
    const { container } = render(
      <>
        <AttentionKpiCards kpis={kpis} gridlock={OVER_CAPACITY} />
        <MixKpiCards kpis={kpis} />
      </>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
