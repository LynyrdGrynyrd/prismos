import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PortfolioKpiCards } from '../PortfolioKpiCards';

// Mock the store
vi.mock('@/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      prismProjects: [
        {
          id: '1',
          name: 'Test Project',
          status: 'active',
          stage: 'development',
          innovationType: 'incremental',
          financials: { ecv: 500000, resourcesRemaining: 100000, resourcesRemainingUnit: 'dollars' },
          prismEvaluations: [
            { calculations: { ps: 72, totalScore: 75 } },
          ],
          gateDecisions: [],
        },
        {
          id: '2',
          name: 'Risk Project',
          status: 'active',
          stage: 'scoping',
          innovationType: 'transformational',
          financials: { ecv: 100000, resourcesRemaining: 200000, resourcesRemainingUnit: 'dollars' },
          prismEvaluations: [
            { calculations: { ps: 30, totalScore: 45 } },
          ],
          gateDecisions: [],
        },
      ],
      prismIdeas: [
        { id: 'i1', status: 'submitted' },
        { id: 'i2', status: 'under-review' },
        { id: 'i3', status: 'promoted' },
      ],
    }),
}));

describe('PortfolioKpiCards', () => {
  it('renders all 5 KPI card titles', () => {
    render(<PortfolioKpiCards />);

    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('Total Pipeline Value')).toBeInTheDocument();
    expect(screen.getByText('Average Ps')).toBeInTheDocument();
    expect(screen.getByText('High Risk')).toBeInTheDocument();
    expect(screen.getByText('Pending Ideas')).toBeInTheDocument();
  });

  it('displays the pipeline value as formatted currency', () => {
    render(<PortfolioKpiCards />);

    // 500000 + 100000 = 600000 → "$600K"
    expect(screen.getByText('$600K')).toBeInTheDocument();
  });

  it('displays average Ps as percentage', () => {
    render(<PortfolioKpiCards />);

    // Mean of 72 and 30 = 51.0%
    expect(screen.getByText('51.0%')).toBeInTheDocument();
  });

  it('shows high risk count for projects with Ps < 40', () => {
    render(<PortfolioKpiCards />);

    // 1 high risk project (Ps=30) — find within the High Risk card
    const highRiskTitle = screen.getByText('High Risk');
    const card = highRiskTitle.closest('[class*="card"]');
    expect(card).toBeInTheDocument();
    // The value "1" should be present in the card
    expect(card?.textContent).toContain('1');
  });
});
