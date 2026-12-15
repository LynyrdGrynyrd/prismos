import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it, vi } from 'vitest';
import { CashFlowTable } from '../CashFlowTable';

describe('CashFlowTable (U-24)', () => {
  it('takes a grouped amount and adds it as a number', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CashFlowTable cashFlows={[]} pv={0} onAddCashFlow={onAdd} onRemoveCashFlow={vi.fn()} />);
    await user.type(screen.getByLabelText('Year after launch'), '1');
    const amount = screen.getByLabelText('Amount ($)');
    await user.type(amount, '500,000');
    await user.tab();
    expect(amount).toHaveValue('500,000');
    await user.click(screen.getByRole('button', { name: /Add Row/ }));
    expect(onAdd).toHaveBeenCalledWith({ year: 1, amount: 500000 });
    expect(amount).toHaveValue('');
  });

  it('adds nothing when the amount is not a number', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CashFlowTable cashFlows={[]} pv={0} onAddCashFlow={onAdd} onRemoveCashFlow={vi.fn()} />);
    await user.type(screen.getByLabelText('Year after launch'), '1');
    await user.type(screen.getByLabelText('Amount ($)'), '-');
    await user.click(screen.getByRole('button', { name: /Add Row/ }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a year and an amount.');
  });

  // B-02: a second row for a year was accepted, and removing one removed every row of that year.
  it.each([
    ['3', 'Year 3 already has a cash flow.'],
    ['1.5', 'Enter the year after launch as a whole number from 0 to 50.'],
    ['-2', 'Enter the year after launch as a whole number from 0 to 50.'],
    // Owner, 2026-12-15: a calendar year was taken, and as the discount exponent it priced the row near $0.
    ['2027', 'Enter the year after launch as a whole number from 0 to 50.'],
  ])('refuses year %s and says why', async (year, message) => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(<CashFlowTable cashFlows={[{ year: 3, amount: 3900000 }]} pv={0} onAddCashFlow={onAdd} onRemoveCashFlow={vi.fn()} />);
    await user.type(screen.getByLabelText('Year after launch'), year);
    await user.type(screen.getByLabelText('Amount ($)'), '100000');
    await user.click(screen.getByRole('button', { name: /Add Row/ }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Year after launch')).toHaveAttribute('aria-invalid', 'true');
  });

  it('removes the one row pressed, by its place in the stored list, even with a repeated year', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const cashFlows = [
      { year: 4, amount: 400 },
      { year: 3, amount: 3900000 },
      { year: 3, amount: 100000 },
    ];
    render(<CashFlowTable cashFlows={cashFlows} pv={0} onAddCashFlow={vi.fn()} onRemoveCashFlow={onRemove} />);

    const removes = screen.getAllByRole('button', { name: 'Remove year 3' });
    await user.click(removes[1]!);
    expect(onRemove).toHaveBeenCalledWith(2);
  });

  it('titles itself as a section (B-19)', () => {
    render(<CashFlowTable cashFlows={[]} pv={0} onAddCashFlow={vi.fn()} onRemoveCashFlow={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Cash Flow Projections' })).toBeInTheDocument();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(
      <CashFlowTable cashFlows={[{ year: 1, amount: 500000 }]} pv={476190} onAddCashFlow={vi.fn()} onRemoveCashFlow={vi.fn()} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
