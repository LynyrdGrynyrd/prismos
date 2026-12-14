import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FuzzyPayoffCalculator } from '../FuzzyPayoffCalculator';

describe('FuzzyPayoffCalculator', () => {
  // C-01: each keystroke was parsed and reformatted, so "-" and "." were dropped.
  it('keeps a typed minus and decimal point', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffCalculator />);
    const pessimistic = screen.getByLabelText('Pessimistic NPV ($)');
    const optimistic = screen.getByLabelText('Optimistic NPV ($)');

    await user.clear(pessimistic);
    await user.type(pessimistic, '-3500000');
    await user.clear(optimistic);
    await user.type(optimistic, '12000000.75');
    await user.tab();

    expect(pessimistic).toHaveValue('-3,500,000');
    expect(optimistic).toHaveValue('12,000,000.75');
    expect(screen.getByText(/^Straddle \(most-likely > 0\)/)).toBeInTheDocument();
  });

  it('leaves a cleared field empty and shows no result until it holds a number', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffCalculator />);
    const pessimistic = screen.getByLabelText('Pessimistic NPV ($)');

    await user.clear(pessimistic);

    expect(pessimistic).toHaveValue('');
    expect(screen.queryByText('Real Option Value (ROV)')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says what is wrong when the range is out of order', async () => {
    const user = userEvent.setup();
    render(<FuzzyPayoffCalculator />);
    const optimistic = screen.getByLabelText('Optimistic NPV ($)');

    await user.clear(optimistic);
    await user.type(optimistic, '-5000000');

    expect(screen.getByRole('alert')).toHaveTextContent('Pessimistic must be below optimistic, with most likely between them.');
    expect(optimistic).toHaveAttribute('aria-invalid', 'true');
  });
});
