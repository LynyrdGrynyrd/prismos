import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NpviCalculator } from '../NpviCalculator';

/** The badge under "Performance Benchmark", apart from the reference list below it. */
function band(): Element | null {
  return screen.getByText('Performance Benchmark').nextElementSibling;
}

describe('NpviCalculator', () => {
  it('bands NPVI as the dashboard does: 30% is best-in-class, 22% average, 15% under-performing', async () => {
    const user = userEvent.setup();
    render(<NpviCalculator />);
    const revenue = screen.getByLabelText(/Revenue from New Products/);

    expect(screen.getByText('30.0%')).toBeInTheDocument();
    expect(band()).toHaveTextContent('Best-in-class');

    await user.clear(revenue);
    await user.type(revenue, '11000000');
    expect(band()).toHaveTextContent('Average');

    await user.clear(revenue);
    await user.type(revenue, '7500000');
    expect(band()).toHaveTextContent('Under-performing');
  });

  it('bands the percent it shows: 24.95% shows 24.9% and is average', async () => {
    const user = userEvent.setup();
    render(<NpviCalculator />);
    await user.clear(screen.getByLabelText('Total Annual Sales'));
    await user.type(screen.getByLabelText('Total Annual Sales'), '20000');
    await user.clear(screen.getByLabelText(/Revenue from New Products/));
    await user.type(screen.getByLabelText(/Revenue from New Products/), '4990');

    expect(screen.getByText('24.9%')).toBeInTheDocument();
    expect(band()).toHaveTextContent('Average');
  });

  it('exposes the selected lookback period as pressed, in a named group (C-14)', async () => {
    const user = userEvent.setup();
    render(<NpviCalculator />);
    const group = screen.getByRole('group', { name: 'Lookback Period' });
    expect(within(group).getByRole('button', { name: '5 years' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(group).getByRole('button', { name: '10 years' }));

    expect(within(group).getByRole('button', { name: '10 years' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: '5 years' })).toHaveAttribute('aria-pressed', 'false');
  });
});
