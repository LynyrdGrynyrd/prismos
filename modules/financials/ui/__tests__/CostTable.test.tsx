import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { calculateAllFinancials, type ProjectFinancials } from '@/modules/financials/model';
import { CostTable } from '../CostTable';

/** The table over financials that take each edit, as the store does; F $100K, D $600K, V $700K, C $500K. */
function renderTable({ gate = 3, ...overrides }: Partial<ProjectFinancials> & { gate?: number } = {}) {
  const onUpdate = vi.fn();
  function Harness() {
    const [financials, setFinancials] = useState(() => calculateAllFinancials({ ...makeProject().financials, ...overrides }, gate));
    return (
      <CostTable
        financials={financials}
        gate={gate}
        onUpdate={(patch) => {
          onUpdate(patch);
          setFinancials((current) => calculateAllFinancials({ ...current, ...patch }, gate));
        }}
      />
    );
  }
  return { onUpdate, ...render(<Harness />) };
}

const stageRow = (name: string) => within(screen.getByRole('rowheader', { name }).closest('tr')!);
const total = () => screen.getByTestId('still-ahead-total');

describe('CostTable', () => {
  it('has nothing ahead once the product is launched, whatever its launch cost', () => {
    renderTable({ gate: 6, actualCostByStage: { launch: 400_000 } });
    expect(total()).toHaveTextContent('$0');
  });

  it('has a row per stage with its plan, estimate and spend, and shows what is still ahead', () => {
    renderTable({ actualCostByStage: { development: 250_000 }, plannedCostByStage: { development: 550_000 } });

    expect(screen.getAllByRole('rowheader').map((header) => header.textContent)).toEqual([
      'Feasibility (F)', 'Development (D)', 'Testing (V)', 'Launch (C)', 'Total',
    ]);
    expect(screen.getByLabelText('Development plan ($)')).toHaveValue('550,000');
    expect(screen.getByLabelText('Development estimate (D, $)')).toHaveValue('600,000');
    expect(screen.getByLabelText('Development spent ($)')).toHaveValue('250,000');
    expect(stageRow('Development (D)').getByText('$350,000')).toBeInTheDocument();
    // Feasibility is behind Gate 3: nothing of it is ahead, and that is not a $0.
    expect(stageRow('Feasibility (F)').getByText('—')).toBeInTheDocument();
    expect(total()).toHaveTextContent('$1,550,000');
  });

  // Clearing an estimate counted it as $0 ahead, and nothing said so.
  it('tells an estimate nobody entered from one of $0', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable();
    const testing = screen.getByLabelText('Testing estimate (V, $)');

    await user.clear(testing);
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith({ validationCost: 0 });
    expect(testing).toHaveValue('');
    expect(stageRow('Testing (V)').getByText('—')).toBeInTheDocument();

    await user.type(testing, '0');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith({ validationCost: 0, zeroCosts: ['validationCost'] });
    expect(testing).toHaveValue('0');
    expect(stageRow('Testing (V)').getByText('$0')).toBeInTheDocument();

    await user.clear(testing);
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith({ validationCost: 0, zeroCosts: [] });
    expect(testing).toHaveValue('');
  });

  it('takes what is spent off what is still ahead', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable();
    expect(total()).toHaveTextContent('$1,800,000');

    await user.type(screen.getByLabelText('Development spent ($)'), '300,000');
    await user.tab();

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ actualCostByStage: { development: 300_000 } });
    expect(total()).toHaveTextContent('$1,500,000');
  });

  it('saves a plan under its stage and keeps the other stages', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable({ plannedCostByStage: { development: 550_000, scoping: 9 } });

    await user.type(screen.getByLabelText('Feasibility plan ($)'), '90000{Enter}');

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ plannedCostByStage: { development: 550_000, scoping: 9, 'business-case': 90_000 } });
  });

  it.each([
    ['Development plan ($)', 'plannedCostByStage'],
    ['Development spent ($)', 'actualCostByStage'],
  ] as const)('drops the stage when "%s" is emptied, so an unknown is not a 0', async (label, key) => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable({ [key]: { development: 550_000, testing: 1 } });

    await user.clear(screen.getByLabelText(label));
    await user.tab();

    expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ [key]: { testing: 1 } });
  });

  it('refuses a negative cost and says why', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable();
    const spent = screen.getByLabelText('Testing spent ($)');

    await user.type(spent, '-5');
    await user.tab();

    expect(onUpdate).not.toHaveBeenCalled();
    expect(spent).toHaveAttribute('aria-invalid', 'true');
    expect(spent).toHaveAccessibleDescription('Enter 0 or more');
  });

  it('says so beside a stage that spent more than its estimate', () => {
    renderTable({ actualCostByStage: { development: 650_000, 'business-case': 120_000, testing: 700_000 } });

    expect(screen.getByLabelText('Development spent ($)')).toHaveAccessibleDescription(
      'Development spent $50,000 more than its estimate. Raise the estimate if more is to come.',
    );
    // A stage behind the project has nothing more to come.
    expect(screen.getByLabelText('Feasibility spent ($)')).toHaveAccessibleDescription('Feasibility spent $20,000 more than its estimate.');
    // All of it spent is not more than all of it.
    expect(screen.getByLabelText('Testing spent ($)')).not.toHaveAccessibleDescription();
  });

  describe('the unit of what is still ahead', () => {
    it('is dollars, a total that nobody types', () => {
      renderTable();
      expect(screen.getByRole('radio', { name: 'Dollars ($1,800,000)' })).toBeChecked();
      expect(screen.queryByLabelText('Person-days still ahead')).toBeNull();
    });

    it('can be person-days, which start empty and say they are not ranked against dollars', async () => {
      const user = userEvent.setup();
      const { onUpdate } = renderTable();

      await user.click(screen.getByRole('radio', { name: 'Person-days' }));
      // $1.8M still ahead must not turn into 1.8 million person-days.
      expect(onUpdate).toHaveBeenLastCalledWith({ resourcesRemainingUnit: 'person-days', resourcesRemaining: 0 });
      const days = screen.getByLabelText('Person-days still ahead');
      expect(days).toHaveValue('');
      expect(days).toHaveAccessibleDescription('Not ranked against projects measured in dollars.');

      await user.type(days, '1,200{Enter}');
      expect(onUpdate).toHaveBeenLastCalledWith({ resourcesRemaining: 1200 });

      await user.click(screen.getByRole('radio', { name: /^Dollars/ }));
      expect(onUpdate).toHaveBeenLastCalledWith({ resourcesRemainingUnit: 'dollars' });
      expect(screen.queryByLabelText('Person-days still ahead')).toBeNull();
    });
  });

  it('has no axe violations, with an overrun and person-days showing', async () => {
    const { container } = renderTable({ actualCostByStage: { development: 650_000 }, resourcesRemainingUnit: 'person-days', resourcesRemaining: 40 });
    expect(await axe(container)).toHaveNoViolations();
  });
});
