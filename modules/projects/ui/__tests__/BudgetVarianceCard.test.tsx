import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { BudgetVarianceCard } from '../BudgetVarianceCard';

/** A project in Testing, with this plan and spend for Development, and Testing part spent. */
function show(planned: number, actual: number) {
  const base = makeProject({ stage: 'testing', gateNumber: 4 });
  const financials = {
    ...base.financials,
    plannedCostByStage: { development: planned, testing: 500_000 },
    actualCostByStage: { development: actual, testing: 210_000 },
  };
  return render(<BudgetVarianceCard project={{ ...base, financials }} />);
}

const row = (term: string) => screen.getByText(term).nextElementSibling?.textContent;

describe('BudgetVarianceCard', () => {
  it('shows nothing until a finished stage has a plan and a spend', () => {
    const { container } = render(<BudgetVarianceCard project={makeProject()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says how far over plan the finished stage ran, and names it', async () => {
    const { container } = show(1_200_000, 1_350_000);
    const badge = screen.getByText('12.5% over plan');
    expect(badge).toHaveClass('bg-destructive/10', 'text-destructive');
    expect(badge.querySelector('svg')).toHaveClass('lucide-trending-up');
    expect(screen.getByRole('heading', { level: 2, name: 'Budget Status' })).toBeInTheDocument();
    expect(screen.getByText('Development')).toBeInTheDocument();
    expect([row('Planned'), row('Spent'), row('Over')]).toEqual(['$1.2M', '$1.4M', '$150K']);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('says under plan without a second minus sign', () => {
    show(1_000_000, 600_000);
    const badge = screen.getByText('40.0% under plan');
    expect(badge.querySelector('svg')).toHaveClass('lucide-trending-down');
    expect(row('Left over')).toBe('$400K');
  });

  it('calls a small difference on plan', () => {
    show(1_000_000, 1_020_000);
    expect(screen.getByText('On plan')).toHaveClass('bg-success/10', 'text-success');
  });
});
