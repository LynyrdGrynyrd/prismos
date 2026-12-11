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
    await user.type(screen.getByLabelText('Year'), '1');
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
    await user.type(screen.getByLabelText('Year'), '1');
    await user.type(screen.getByLabelText('Amount ($)'), 'abc');
    await user.click(screen.getByRole('button', { name: /Add Row/ }));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('passes vitest-axe WCAG AA audit', async () => {
    const { container } = render(
      <CashFlowTable cashFlows={[{ year: 1, amount: 500000 }]} pv={476190} onAddCashFlow={vi.fn()} onRemoveCashFlow={vi.fn()} />,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
