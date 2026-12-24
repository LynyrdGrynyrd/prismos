import { useState } from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { axe } from 'vitest-axe';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CashFlow } from '../cash-flow-grid';
import { CashFlowTable } from '../CashFlowTable';

vi.mock('sonner', () => ({ toast: vi.fn() }));

let stored: readonly CashFlow[];
const onDiscountRate = vi.fn();

/** The grid over cash flows that take each edit, as the store does; `stored` is what it holds. */
function renderGrid(initial: CashFlow[] = []) {
  stored = initial;
  function Harness() {
    const [cashFlows, setCashFlows] = useState<readonly CashFlow[]>(initial);
    return (
      <CashFlowTable
        cashFlows={cashFlows}
        discountRate={0.05}
        pv={1_234_567.891}
        onEditCashFlows={(edit) => {
          stored = edit(stored);
          setCashFlows(stored);
        }}
        onDiscountRate={onDiscountRate}
      />
    );
  }
  return render(<Harness />);
}

const cell = (year: number) => screen.getByLabelText(`Cash flow in year ${year}`);
const years = () => screen.getAllByRole('rowheader').map((header) => header.textContent);
/** Presses Undo in the last toast. */
const undo = () => act(() => (vi.mocked(toast).mock.lastCall![1]!.action as unknown as { onClick: () => void }).onClick());

describe('CashFlowTable', () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
    onDiscountRate.mockClear();
  });

  it('opens on years 1 to 5 and stores nothing for them', async () => {
    const user = userEvent.setup();
    renderGrid();
    expect(years()).toEqual(['1', '2', '3', '4', '5']);

    await user.click(cell(1));
    await user.tab();
    expect(stored).toEqual([]);
    expect(screen.getByTestId('pv-display')).toHaveTextContent('—');
  });

  it('edits a year in place, and Enter goes to the next year', async () => {
    const user = userEvent.setup();
    renderGrid([{ year: 2, amount: 5 }]);

    await user.click(cell(1));
    await user.keyboard('500,000{Enter}');
    expect(cell(2)).toHaveFocus();
    await user.clear(cell(2));
    await user.keyboard('-20.5{Enter}');
    expect(cell(3)).toHaveFocus();

    expect(stored).toEqual([{ year: 2, amount: -20.5 }, { year: 1, amount: 500_000 }]);
    expect(cell(1)).toHaveValue('500,000');
  });

  it('takes an emptied year out of what is stored', async () => {
    const user = userEvent.setup();
    renderGrid([{ year: 1, amount: 10 }, { year: 2, amount: 20 }]);
    await user.clear(cell(1));
    await user.tab();
    expect(stored).toEqual([{ year: 2, amount: 20 }]);
    expect(cell(1)).toHaveValue('');
  });

  it('goes from the last year to Add year with Enter, and on to the new year', async () => {
    const user = userEvent.setup();
    renderGrid();
    await user.click(cell(5));
    await user.keyboard('5{Enter}');
    expect(screen.getByRole('button', { name: 'Add year 6' })).toHaveFocus();
    // The Enter that got here must not press the button too.
    expect(years()).toHaveLength(5);
    await user.keyboard('{Enter}');
    expect(cell(6)).toHaveFocus();
    expect(stored).toEqual([{ year: 5, amount: 5 }]);
  });

  it('adds the launch year, before year 1', async () => {
    const user = userEvent.setup();
    renderGrid();
    await user.click(screen.getByRole('button', { name: 'Add launch year' }));
    expect(years()).toEqual(['0 (launch)', '1', '2', '3', '4', '5']);
    expect(cell(0)).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Add launch year' })).toBeNull();
  });

  describe('a column pasted from a spreadsheet', () => {
    it('fills down from the focused year, past the last one', async () => {
      const user = userEvent.setup();
      renderGrid([{ year: 3, amount: 3 }, { year: 4, amount: 4 }]);
      await user.click(cell(4));
      await user.paste('1,200,000\r\n$2,800,000\r\n(300)\r\n');

      expect(years()).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(cell(4)).toHaveValue('1,200,000');
      expect(cell(5)).toHaveValue('2,800,000');
      expect(cell(6)).toHaveValue('-300');
      expect(cell(6)).toHaveFocus();
      expect(stored).toEqual([{ year: 3, amount: 3 }, { year: 4, amount: 1_200_000 }, { year: 5, amount: 2_800_000 }, { year: 6, amount: -300 }]);
    });

    it('reads one row split by tabs, and wins over what was typed in the cell first', async () => {
      const user = userEvent.setup();
      renderGrid();
      await user.type(cell(1), '99');
      await user.paste('100\t200');
      await user.tab();
      expect(stored).toEqual([{ year: 1, amount: 100 }, { year: 2, amount: 200 }]);
    });

    it('leaves one pasted number to the field', async () => {
      const user = userEvent.setup();
      renderGrid();
      await user.click(cell(1));
      await user.paste('$1,400,000');
      await user.tab();
      expect(stored).toEqual([{ year: 1, amount: 1_400_000 }]);
    });

    it('changes nothing when it is not one column or row of numbers, and says so', async () => {
      const user = userEvent.setup();
      renderGrid([{ year: 1, amount: 10 }]);
      await user.click(cell(1));
      await user.paste('Year\tCash\n1\t500');
      expect(stored).toEqual([{ year: 1, amount: 10 }]);
      expect(screen.getByRole('alert')).toHaveTextContent('Paste one column or one row of numbers.');
    });

    it('stops at year 50', async () => {
      const user = userEvent.setup();
      renderGrid([{ year: 49, amount: 10 }]);
      await user.click(cell(49));
      await user.paste('1\n2\n3');
      expect(stored).toEqual([{ year: 49, amount: 10 }]);
      expect(screen.getByRole('alert')).toHaveTextContent('Years stop at 50. Paste 2 numbers or fewer here.');
    });
  });

  describe('removing a year', () => {
    it('takes its row and its amount out, moves focus on, and Undo brings both back', async () => {
      const user = userEvent.setup();
      renderGrid([{ year: 1, amount: 10 }, { year: 2, amount: 20 }]);
      await user.click(screen.getByRole('button', { name: 'Remove year 1' }));

      expect(years()).toEqual(['2', '3', '4', '5']);
      expect(stored).toEqual([{ year: 2, amount: 20 }]);
      expect(cell(2)).toHaveFocus();
      expect(toast).toHaveBeenCalledWith('Year 1 removed', expect.anything());

      undo();
      expect(years()).toEqual(['1', '2', '3', '4', '5']);
      expect(cell(1)).toHaveValue('10');
    });

    it('keeps an amount entered for the year since', async () => {
      const user = userEvent.setup();
      renderGrid([{ year: 1, amount: 10 }]);
      await user.click(screen.getByRole('button', { name: 'Remove year 1' }));
      await user.click(screen.getByRole('button', { name: 'Add year 1' }));
      await user.keyboard('77{Enter}');
      undo();
      expect(stored).toEqual([{ year: 1, amount: 77 }]);
    });

    // An older version could store a year twice; removing one took out both.
    it.each([0, 1])('takes out only the row pressed when a year is stored twice, and Undo puts it back (row %i)', async (row) => {
      const user = userEvent.setup();
      const twice = [{ year: 3, amount: 3_900_000 }, { year: 3, amount: 100_000 }];
      renderGrid([{ year: 4, amount: 400 }, ...twice]);
      await user.click(screen.getAllByRole('button', { name: 'Remove year 3' })[row]!);
      expect(stored).toEqual([{ year: 4, amount: 400 }, twice[1 - row]]);
      undo();
      expect(stored).toEqual([{ year: 4, amount: 400 }, twice[1 - row], twice[row]]);
    });
  });

  it('names the rate risk-free and the PV the value at launch, in whole dollars', async () => {
    const user = userEvent.setup();
    renderGrid([{ year: 1, amount: 10 }]);
    expect(screen.getByText('Payoff: value at launch (PV)')).toBeInTheDocument();
    expect(screen.getByTestId('pv-display')).toHaveTextContent('$1,234,568');

    const rate = screen.getByLabelText('Discount rate (risk-free, %)');
    expect(rate).toHaveValue(5);
    await user.clear(rate);
    await user.type(rate, '8');
    await user.tab();
    expect(onDiscountRate).toHaveBeenCalledExactlyOnceWith(0.08);
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = renderGrid([{ year: 1, amount: 500_000 }]);
    expect(screen.getByRole('heading', { level: 2, name: 'Cash Flows After Launch ($)' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
