import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { OptimizerCompareCard } from '../OptimizerCompareCard';
import { GREEDY_COUNTEREXAMPLE_PROJECTS } from '@/modules/scenarios/model/__tests__/optimizer-projects';

/** Picks an algorithm in the Radix Select. */
async function chooseAlgorithm(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(screen.getByRole('combobox', { name: 'Algorithm' }));
  await user.click(screen.getByRole('option', { name }));
}

describe('OptimizerCompareCard', () => {
  // Radix Select calls these, and jsdom lacks them.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  it('suggests the cheapest fundable project as the budget to try when none fits (A-11)', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    await chooseAlgorithm(user, /^MILP \(exact optimum\)$/);
    await user.type(screen.getByLabelText('Budget ($)'), '1');
    await user.click(screen.getByRole('button', { name: /^Run$/ }));
    // Costs are 7, 5 and 5: a budget of 5 funds one project.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "No feasible portfolio at this budget — every project's cost exceeds it. Try a budget of at least $5.",
    );
  });

  it('cites Cooper on the algorithm label, with no framing paragraph (U-23)', () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    expect(screen.queryByText(/practitioner standard/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MILP does not supersede greedy/i)).not.toBeInTheDocument();
    const label = screen.getByText('Algorithm').parentElement!;
    expect(label).toContainElement(screen.getByRole('button', { name: 'Show 1 Cooper RTM 2025' }));
  });

  it('shows empty state when no projects supplied', () => {
    render(<OptimizerCompareCard projects={[]} />);
    expect(screen.getByText(/No active projects to optimize/i)).toBeInTheDocument();
  });

  // UX review, 2026-12-15: Run sat disabled with no reason until a budget was entered.
  it('says why Run cannot go without a budget, and moves focus to the budget', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    const budget = screen.getByLabelText('Budget ($)');
    expect(screen.queryByText('Enter a budget above $0.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Run$/ }));
    expect(screen.getByText('Enter a budget above $0.')).toBeInTheDocument();
    expect(budget).toHaveAttribute('aria-invalid', 'true');
    expect(budget).toHaveFocus();

    fireEvent.change(budget, { target: { value: '10' } });
    expect(screen.queryByText('Enter a budget above $0.')).not.toBeInTheDocument();
  });

  // NOTE: Radix Select option-click interaction is unreliable in jsdom (Portal
  // rendering breaks subtree assertion). MILP correctness is exhaustively
  // covered at the unit level (modules/scenarios/model/__tests__/optimizer-milp.test.ts, 17 tests).
  // Card-level UI integration tests cover the surface that doesn't depend on
  // the Radix Select interaction.

  // Owner, 2026-12-15: the budget was a plain number box with no unit and no thousands separators.
  it('takes the budget in dollars with grouped digits', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    const budget = screen.getByLabelText('Budget ($)');
    await user.type(budget, '1000000');
    await user.tab();
    expect(budget).toHaveValue('1,000,000');
  });

  it('says why a typed budget not above zero cannot run (A-20)', () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    const budget = screen.getByLabelText('Budget ($)');
    fireEvent.change(budget, { target: { value: '-100' } });
    // Run stays enabled: pressing it says why and moves focus to the budget.
    expect(screen.getByRole('button', { name: /^Run$/ })).toBeEnabled();
    expect(budget).toHaveAttribute('aria-invalid', 'true');
    expect(budget).toHaveAccessibleDescription('Enter a budget above $0.');
    fireEvent.change(budget, { target: { value: '10' } });
    expect(budget).toHaveAttribute('aria-invalid', 'false');
    expect(screen.queryByText('Enter a budget above $0.')).toBeNull();
  });

  it('keeps Run focusable while the MILP runs, so focus stays on it (A-14)', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    await chooseAlgorithm(user, /^MILP \(exact optimum\)$/);
    await user.type(screen.getByLabelText('Budget ($)'), '10');
    const run = screen.getByRole('button', { name: /^Run$/ });
    run.focus();
    // Hold the run at its yield to the browser, so the busy state can be seen.
    vi.useFakeTimers();
    try {
      fireEvent.click(run);
      await act(async () => {
        await vi.dynamicImportSettled();
      });
      expect(run).toHaveAttribute('aria-disabled', 'true');
      expect(run).not.toBeDisabled();
      expect(run).toHaveFocus();
      await act(async () => {
        await vi.runAllTimersAsync();
      });
    } finally {
      vi.useRealTimers();
    }
    expect(await screen.findByText('MILP optimum')).toBeInTheDocument();
    expect(run).not.toHaveAttribute('aria-disabled');
    expect(run).toHaveFocus();
  });

  it('titles the card with the section heading, and states results without taglines (A-30)', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Cooper-extending Optimizer' })).toBeInTheDocument();
    await chooseAlgorithm(user, /^MILP \(exact optimum\)$/);
    // A budget of 7 funds P_high alone, which is also the optimum.
    await user.type(screen.getByLabelText('Budget ($)'), '7');
    await user.click(screen.getByRole('button', { name: /^Run$/ }));
    expect(await screen.findByText('Greedy already found the optimum here.')).toBeInTheDocument();
    expect(screen.queryByText(/at its best/)).toBeNull();
  });

  it('shows no P10 / P90 spread when no Monte Carlo run makes one (A-30)', async () => {
    const user = userEvent.setup();
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    await chooseAlgorithm(user, /^MILP — Scenario Mean/);
    await user.type(screen.getByLabelText('Budget ($)'), '10');
    await user.click(screen.getByRole('button', { name: /^Run$/ }));
    expect(await screen.findByText('MILP (P50 baseline)')).toBeInTheDocument();
    expect(screen.queryByText(/^P10:/)).toBeNull();
    expect(screen.queryByText(/Monte Carlo P10 \/ P50 \/ P90 per-project ECV/)).toBeNull();
    expect(screen.getByText('P10 and P90 equal P50: no project has a Monte Carlo run at its gate.')).toBeInTheDocument();
  });

  it('greedy-only mode does not call MILP and does not show the +ECV callout', async () => {
    render(<OptimizerCompareCard projects={GREEDY_COUNTEREXAMPLE_PROJECTS} />);
    fireEvent.change(screen.getByLabelText('Budget ($)'), { target: { value: '10' } });

    // Default algorithm is 'greedy' — just hit Run
    fireEvent.click(screen.getByRole('button', { name: /^Run$/ }));

    await waitFor(() => {
      expect(screen.getByText('Greedy by PI')).toBeInTheDocument();
    });
    expect(screen.queryByText(/MILP unlocks/i)).toBeNull();
  });
});
