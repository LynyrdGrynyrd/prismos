import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { generatePortfolioKpis } from '@/modules/portfolio/model/portfolio-analytics';
import { PortfolioKpiCards } from '../PortfolioKpiCards';
import { detectGridlock } from '@/modules/portfolio/model/gridlock';

const WITHIN_CAPACITY = detectGridlock([], 10);

const projects = [
  {
    id: '1',
    name: 'Test Project',
    status: 'active',
    stage: 'development',
    innovationType: 'incremental',
    financials: { ecv: 500000, resourcesRemaining: 100000, resourcesRemainingUnit: 'dollars' },
    prismEvaluations: [{ calculations: { ps: 72, totalScore: 75 } }],
  },
  {
    id: '2',
    name: 'Risk Project',
    status: 'active',
    stage: 'scoping',
    innovationType: 'transformational',
    financials: { ecv: 100000, resourcesRemaining: 200000, resourcesRemainingUnit: 'dollars' },
    prismEvaluations: [{ calculations: { ps: 30, totalScore: 45 } }],
  },
];

const ideas = [
  { id: 'i1', status: 'submitted' },
  { id: 'i2', status: 'under-review' },
  { id: 'i3', status: 'promoted' },
];

describe('PortfolioKpiCards', () => {
  it('shows a dash for Average Ps when no project has one (U-12)', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis([], [])} gridlock={WITHIN_CAPACITY} />);

    const tile = screen.getByText('Average Ps (PRISM estimate)').closest('[class*="card"]') as HTMLElement;
    expect(within(tile).getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('cites the exact Ps disclaimer on the Average Ps tile', async () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    // The label row: the title and its citation.
    const tile = screen.getByText('Average Ps (PRISM estimate)').parentElement!;
    fireEvent.focus(within(tile).getByRole('button'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed.',
    );
  });

  it('cites the 2026 gap on the Average Ps tile, as the settings card does (P-09)', async () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    const tile = screen.getByText('Average Ps (PRISM estimate)').parentElement!;
    const button = within(tile).getByRole('button', { name: 'Show 3 sources' });
    fireEvent.focus(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Ps 80% at 71.26 and 87% at 74.88, 15-18 points above the 2025 table',
    );
  });

  it('renders all 5 KPI card titles', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('Total Pipeline Value')).toBeInTheDocument();
    expect(screen.getByText('Average Ps (PRISM estimate)')).toBeInTheDocument();
    expect(screen.getByText('High Risk (Ps < 40%)')).toBeInTheDocument();
    expect(screen.getByText('Pending Ideas')).toBeInTheDocument();
  });

  it('displays the pipeline value as formatted currency', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    // 500000 + 100000 = 600000 → "$600K"
    expect(screen.getByText('$600K')).toBeInTheDocument();
  });

  it('displays average Ps as percentage', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    // Mean of 72 and 30 = 51%
    expect(screen.getByText('51%')).toBeInTheDocument();
  });

  it('shows high risk count for projects with Ps < 40', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={WITHIN_CAPACITY} />);

    // 1 high risk project (Ps=30) — find within the High Risk card
    const highRiskTitle = screen.getByText('High Risk (Ps < 40%)');
    const card = highRiskTitle.closest('[class*="card"]');
    expect(card).toBeInTheDocument();
    // The value "1" should be present in the card
    expect(card?.textContent).toContain('1');
  });

  it('keeps every tile neutral until a status needs attention', () => {
    const accent = (title: string) =>
      screen.getByText(title).closest('.border-l-4')?.className.match(/border-l-(?!4\b)\S+/)?.[0];
    const base = { activeCount: 6, threshold: 10, isGridlocked: false, severity: 'ok' as const, message: '' };
    const { rerender } = render(
      <PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={base} />,
    );
    for (const title of ['Active Projects', 'Total Pipeline Value', 'Average Ps (PRISM estimate)', 'High Risk (Ps < 40%)', 'Pending Ideas']) {
      expect(accent(title)).toBe('border-l-muted-foreground/40');
    }

    rerender(
      <PortfolioKpiCards
        kpis={generatePortfolioKpis(projects as never, ideas as never)}
        gridlock={{ ...base, activeCount: 13, isGridlocked: true, severity: 'critical' }}
      />,
    );
    expect(accent('Active Projects')).toBe('border-l-destructive');
  });

  it('warns on the Active tile only when the portfolio is over capacity', () => {
    const base = { activeCount: 6, threshold: 10, isGridlocked: false, severity: 'ok' as const, message: '' };
    const { rerender } = render(
      <PortfolioKpiCards kpis={generatePortfolioKpis(projects as never, ideas as never)} gridlock={base} />,
    );
    expect(screen.queryByText(/over capacity/i)).not.toBeInTheDocument();

    rerender(
      <PortfolioKpiCards
        kpis={generatePortfolioKpis(projects as never, ideas as never)}
        gridlock={{ ...base, activeCount: 13, isGridlocked: true, severity: 'critical' }}
      />,
    );
    expect(screen.getByText(/over capacity: 13\/10/i)).toBeInTheDocument();
  });

  // UX review 2026-12-15: the tiles named ECV and Ps without saying what they are.
  it('says what Total Pipeline Value and Average Ps measure in their sources popover', () => {
    render(<PortfolioKpiCards kpis={generatePortfolioKpis([], [])} gridlock={WITHIN_CAPACITY} />);
    const sources = screen.getAllByRole('button', { name: /^Show \d+ sources?$/ });
    fireEvent.focus(sources[0]!);
    expect(screen.getByRole('tooltip')).toHaveTextContent(/expected commercial value \(ECV\)/);
    fireEvent.blur(sources[0]!);
    fireEvent.focus(sources[1]!);
    expect(screen.getAllByRole('tooltip').at(-1)).toHaveTextContent(/chance of commercial success/);
  });
});
