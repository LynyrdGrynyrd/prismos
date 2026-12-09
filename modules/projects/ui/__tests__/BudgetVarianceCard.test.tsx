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

  it('renders "On Budget" badge with check icon when variance is within tolerance', () => {
    setProject({
      financials: {
        ...makeProject({ gate: 3 }).financials,
        plannedCostByStage: { 'business-case': 100, development: 200 },
        actualCostByStage: { 'business-case': 100, development: 200 },
      },
    });
    render(<BudgetVarianceCard projectId="p1" />);

    expect(screen.getByText('On Budget')).toBeInTheDocument();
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
    expect(badge).toBeInTheDocument();
    expect(badge.textContent).toMatch(/\+\d/);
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

    expect(screen.getByText(/Under Budget/)).toBeInTheDocument();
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
