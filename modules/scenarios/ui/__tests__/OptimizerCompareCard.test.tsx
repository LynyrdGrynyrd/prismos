import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OptimizerCompareCard } from '../OptimizerCompareCard';
import { GREEDY_COUNTEREXAMPLE_PROJECTS } from '@/modules/scenarios/model/__tests__/optimizer-projects';

describe('OptimizerCompareCard', () => {
  it('renders the Cooper-extending framing copy', () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    expect(screen.getByText(/Greedy-by-PI is the practitioner standard/i)).toBeInTheDocument();
    expect(screen.getByText(/MILP does not supersede greedy/i)).toBeInTheDocument();
  });

  it('shows empty state when no projects supplied', () => {
    render(<OptimizerCompareCard projects={[]} />);
    expect(screen.getByText(/No active projects to optimize/i)).toBeInTheDocument();
  });

  it('disables Run button until a positive numeric budget is entered', () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    const runBtn = screen.getByRole('button', { name: /^Run$/ });
    expect(runBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Budget'), { target: { value: '10' } });
    expect(runBtn).not.toBeDisabled();
  });

  // NOTE: Radix Select option-click interaction is unreliable in jsdom (Portal
  // rendering breaks subtree assertion). MILP correctness is exhaustively
  // covered at the unit level (modules/scenarios/model/__tests__/optimizer-milp.test.ts, 17 tests).
  // Card-level UI integration tests cover the surface that doesn't depend on
  // the Radix Select interaction.

  it('greedy-only mode does not call MILP and does not show the +ECV callout', async () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    fireEvent.change(screen.getByLabelText('Budget'), { target: { value: '10' } });

    // Default algorithm is 'greedy' — just hit Run
    fireEvent.click(screen.getByRole('button', { name: /^Run$/ }));

    await waitFor(() => {
      expect(screen.getByText('Greedy by PI')).toBeInTheDocument();
    });
    expect(screen.queryByText(/MILP unlocks/i)).toBeNull();
  });
});
