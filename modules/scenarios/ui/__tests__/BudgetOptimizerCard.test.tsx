import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { PrismProject } from '@/modules/projects/model';
import { GREEDY_COUNTEREXAMPLE_PROJECTS } from '@/modules/scenarios/model/__tests__/optimizer-projects';
import { BudgetOptimizerCard } from '../BudgetOptimizerCard';

const [template] = GREEDY_COUNTEREXAMPLE_PROJECTS;
const project = (name: string, financials: Partial<PrismProject['financials']>): PrismProject => ({
  ...template!,
  id: name,
  name,
  financials: { ...template!.financials, ...financials },
});

/** The page's part: it holds the selection and the budget. Everything starts selected. */
function Page({ projects, onSelect }: { projects: PrismProject[]; onSelect: (ids: string[]) => void }) {
  const [included, setIncluded] = useState(() => projects.map((p) => p.id));
  const [budget, setBudget] = useState('');
  const select = (ids: string[]) => {
    setIncluded(ids);
    onSelect(ids);
  };
  return (
    <>
      <BudgetOptimizerCard projects={projects} includedIds={included} budget={budget} onBudgetChange={setBudget} onSelect={select} />
      <button type="button" onClick={() => select([])}>Untick all</button>
    </>
  );
}

function setup(projects: PrismProject[] = GREEDY_COUNTEREXAMPLE_PROJECTS) {
  const onSelect = vi.fn();
  const view = render(<Page projects={projects} onSelect={onSelect} />);
  return { onSelect, user: userEvent.setup(), ...view };
}

const budgetBox = () => screen.getByLabelText('Budget ($)');
const runButton = () => screen.getByRole('button', { name: 'Run' });

async function chooseExact(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: 'Method' }));
  await user.click(screen.getByRole('option', { name: 'Highest total ECV (exact)' }));
}

describe('BudgetOptimizerCard', () => {
  // Radix Select calls these, and jsdom lacks them.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.releasePointerCapture = () => undefined;
    Element.prototype.scrollIntoView = () => undefined;
  });

  it('drops its answer once a project it was worked out from changes', async () => {
    const projects = [project('Rich', { ecv: 9, resourcesRemaining: 7 }), project('Small', { ecv: 6, resourcesRemaining: 5 })];
    const { user, rerender } = setup(projects);
    const answer = () => screen.queryByText(/^Funds \d of 2 projects/);
    await user.type(budgetBox(), '20');
    await user.click(runButton());
    expect(answer()).toBeInTheDocument();
    // A new list of the same projects, as after a colleague's new idea, changes nothing.
    rerender(<Page projects={projects.map((p) => ({ ...p }))} onSelect={vi.fn()} />);
    expect(answer()).toBeInTheDocument();
    rerender(<Page projects={projects.map((p, i) => (i === 0 ? { ...p, updatedAt: '2030-01-01T00:00:00.000Z' } : p))} onSelect={vi.fn()} />);
    expect(answer()).toBeNull();
  });

  it("ranks by PI unless told otherwise, selects what the budget funds, and names what it dropped with the reason", async () => {
    const { user, onSelect } = setup([
      project('Rich', { ecv: 9, resourcesRemaining: 7 }),
      project('Too Big', { ecv: 6, resourcesRemaining: 5 }),
      project('Pigment', { ecv: -3, resourcesRemaining: 1 }),
      project('Lab Work', { ecv: 90, resourcesRemaining: 1, resourcesRemainingUnit: 'person-days' }),
      project('Early Idea', { ecv: null, cashFlows: [], resourcesRemaining: 1 }),
    ]);
    expect(screen.getByRole('combobox', { name: 'Method' })).toHaveTextContent('Rank by PI (Cooper)');
    await user.type(budgetBox(), '10{Enter}');
    expect(onSelect).toHaveBeenLastCalledWith(['Rich']);
    const result = screen.getByRole('status');
    expect(result).toHaveTextContent('Funds 1 of 5 projects for $7 of the $10 budget.');
    const reasons = within(result).getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent]);
    expect(reasons).toEqual([
      ['Did not fit the budget:', 'Too Big'],
      ['Worth $0 or less:', 'Pigment'],
      ['Counted in person-days, not dollars:', 'Lab Work'],
      ['Needs a cash flow:', 'Early Idea'],
    ]);
  });

  it('puts the selection back on Undo, and hands the focus to Run', async () => {
    const { user, onSelect } = setup();
    await user.type(budgetBox(), '10');
    await user.click(runButton());
    expect(onSelect).toHaveBeenLastCalledWith(['p_high']);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onSelect).toHaveBeenLastCalledWith(['p_high', 'p_mid_a', 'p_mid_b']);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(runButton()).toHaveFocus();
  });

  it("undoes to the user's own selection after several runs, not to the run before", async () => {
    const { user, onSelect } = setup();
    await user.type(budgetBox(), '10');
    await user.dblClick(runButton());
    await user.type(budgetBox(), '0');
    await user.click(runButton());
    expect(onSelect).toHaveBeenLastCalledWith(['p_high', 'p_mid_a', 'p_mid_b']);
    await user.click(screen.getByRole('button', { name: 'Untick all' }));
    await user.click(runButton());
    await user.click(runButton());
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onSelect).toHaveBeenLastCalledWith([]);
  });

  it('drops its result once the selection is no longer the one it set', async () => {
    const { user } = setup();
    await user.type(budgetBox(), '10');
    await user.click(runButton());
    await user.click(screen.getByRole('button', { name: 'Untick all' }));
    expect(screen.queryByText(/^Funds/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('finds the exact best set when asked, and says what it gains on ranking by PI', async () => {
    const { user, onSelect } = setup();
    await chooseExact(user);
    await user.type(budgetBox(), '10');
    await user.click(runButton());
    expect(await screen.findByText('Funds 2 of 3 projects for $10 of the $10 budget. $3 more ECV than ranking by PI.')).toBeInTheDocument();
    expect(onSelect).toHaveBeenLastCalledWith(['p_mid_a', 'p_mid_b']);
  });

  it('says when ranking by PI already reaches the exact best', async () => {
    const { user } = setup();
    await chooseExact(user);
    await user.type(budgetBox(), '7');
    await user.click(runButton());
    expect(await screen.findByText(/Ranking by PI reaches the same ECV\.$/)).toBeInTheDocument();
  });

  it('says that nothing fits only when nothing fits, and leaves the selection alone', async () => {
    const { user, onSelect } = setup();
    await user.type(budgetBox(), '1');
    await user.click(runButton());
    expect(screen.getByRole('status')).toHaveTextContent('Nothing fits $1: the cheapest project worth funding costs $5.');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('says that nothing is worth funding when every project that fits loses value', async () => {
    const { user, onSelect } = setup([project('Pigment', { ecv: -3, resourcesRemaining: 1 }), project('Flat', { ecv: 0, resourcesRemaining: 1 })]);
    await chooseExact(user);
    await user.type(budgetBox(), '100');
    await user.click(runButton());
    const result = screen.getByRole('status');
    expect(result).toHaveTextContent('Nothing to fund at any budget.');
    expect(result).toHaveTextContent('Worth $0 or less:Pigment, Flat');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('takes the budget in dollars with grouped digits', async () => {
    const { user } = setup();
    await user.type(budgetBox(), '1000000');
    await user.tab();
    expect(budgetBox()).toHaveValue('1,000,000');
  });

  it('says why Run did nothing without a budget above $0, and moves to the field', async () => {
    const { user, onSelect } = setup();
    await user.click(runButton());
    expect(budgetBox()).toHaveFocus();
    expect(budgetBox()).toHaveAttribute('aria-invalid', 'true');
    expect(budgetBox()).toHaveAccessibleDescription('Enter a budget above $0.');
    expect(onSelect).not.toHaveBeenCalled();
    await user.type(budgetBox(), '10');
    expect(screen.queryByText('Enter a budget above $0.')).toBeNull();
  });

  it('keeps Run focusable while the exact method runs, and runs once on a double press', async () => {
    const { user, onSelect } = setup();
    await chooseExact(user);
    await user.type(budgetBox(), '10');
    const run = runButton();
    run.focus();
    // Hold the run at its yield to the browser, so the busy state can be seen.
    vi.useFakeTimers();
    try {
      fireEvent.click(run);
      fireEvent.click(run);
      await act(async () => {
        await vi.dynamicImportSettled();
      });
      expect(run).toHaveAttribute('aria-disabled', 'true');
      expect(run).toHaveFocus();
      await act(async () => {
        await vi.runAllTimersAsync();
      });
    } finally {
      vi.useRealTimers();
    }
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(run).not.toHaveAttribute('aria-disabled');
    expect(run).toHaveFocus();
  });

  it('keeps the solver jargon off the screen, and has no axe violations with a result on it', async () => {
    const { user, container } = setup();
    await user.click(screen.getByRole('combobox', { name: 'Method' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Rank by PI (Cooper)', 'Highest total ECV (exact)']);
    await user.keyboard('{Escape}');
    await user.type(budgetBox(), '10');
    await user.click(runButton());
    expect(container).not.toHaveTextContent(/MILP|greedy|P10|Scenario Mean/i);
    expect(await axe(container)).toHaveNoViolations();
  });
});
