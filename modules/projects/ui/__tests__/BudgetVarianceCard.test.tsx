import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStore } from '@/composition/store';
import { BudgetVarianceCard } from '../BudgetVarianceCard';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model/prism-project';

function setProject(overrides: Partial<PrismProject>) {
  useStore.setState({
    prismProjects: [{ ...makeProject({ gate: 3 }), id: 'p1', ...overrides }],
  });
}

describe('BudgetVarianceCard', () => {
  beforeEach(() => {
    useStore.setState({ prismProjects: [], updatePrismProject: vi.fn() });
  });

  it('renders "No Budget Data" badge when planned + actual are missing', () => {
    setProject({});
    render(<BudgetVarianceCard projectId="p1" />);

    expect(screen.getByText('No Budget Data')).toBeInTheDocument();
  });

  it('titles the card as a section, in the one heading rhythm (B-19)', () => {
    setProject({});
    render(<BudgetVarianceCard projectId="p1" />);
    expect(screen.getByRole('heading', { level: 2, name: 'Budget Status' })).toBeInTheDocument();
  });

  it('renders "On Budget" badge with check icon when variance is within tolerance', () => {
    setProject({
      financials: {
        ...makeProject({ gate: 3 }).financials,
        plannedCostByStage: { 'business-case': 100, development: 200 },
        actualCostByStage: { 'business-case': 100, development: 200 },
      },
    });
    render(<BudgetVarianceCard projectId="p1" />);

    const badge = screen.getByText('On Budget');
    expect(badge).toHaveClass('bg-emerald-100', 'dark:bg-emerald-950');
    expect(badge.querySelector('svg')).toHaveClass('lucide-check-circle');
  });

  it('renders "Over Budget" badge with TrendingUp icon when actual > planned', () => {
    setProject({
      financials: {
        ...makeProject({ gate: 3 }).financials,
        plannedCostByStage: { 'business-case': 100 },
        actualCostByStage: { 'business-case': 130 },
      },
    });
    render(<BudgetVarianceCard projectId="p1" />);

    const badge = screen.getByText(/Over Budget/);
    expect(badge.textContent).toMatch(/\+\d/);
    expect(badge).toHaveClass('bg-rose-100', 'dark:bg-rose-950');
    expect(badge.querySelector('svg')).toHaveClass('lucide-trending-up');
  });

  it('renders "Under Budget" badge when actual < planned', () => {
    setProject({
      financials: {
        ...makeProject({ gate: 3 }).financials,
        plannedCostByStage: { 'business-case': 100 },
        actualCostByStage: { 'business-case': 60 },
      },
    });
    render(<BudgetVarianceCard projectId="p1" />);

    const badge = screen.getByText(/Under Budget/);
    expect(badge).toHaveClass('bg-slate-100', 'dark:bg-slate-800');
    expect(badge.querySelector('svg')).toHaveClass('lucide-trending-down');
  });

  it('renders Planned / Actual / Variance dl when budget data present', () => {
    setProject({
      financials: {
        ...makeProject({ gate: 3 }).financials,
        plannedCostByStage: { 'business-case': 100_000 },
        actualCostByStage: { 'business-case': 130_000 },
      },
    });
    render(<BudgetVarianceCard projectId="p1" />);

    expect(screen.getByText('Planned')).toBeInTheDocument();
    expect(screen.getByText('Actual')).toBeInTheDocument();
    expect(screen.getByText('Variance')).toBeInTheDocument();
  });

  it('hides the dl when status is no-data', () => {
    setProject({});
    render(<BudgetVarianceCard projectId="p1" />);

    expect(screen.queryByText('Planned')).toBeNull();
    expect(screen.queryByText('Actual')).toBeNull();
  });
});
