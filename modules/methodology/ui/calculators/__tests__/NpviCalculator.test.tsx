import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NpviCalculator } from '../NpviCalculator';

describe('NpviCalculator', () => {
  it('gives the share, and the usual range only for the five-year window it describes', async () => {
    const user = userEvent.setup();
    render(<NpviCalculator />);
    expect(screen.getByText('30.0%')).toBeInTheDocument();
    expect(screen.getByText('25–32%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '3 years' }));
    expect(screen.queryByText('25–32%')).toBeNull();
  });

  it('exposes the selected lookback period as pressed, in a named group', async () => {
    const user = userEvent.setup();
    render(<NpviCalculator />);
    const group = screen.getByRole('group', { name: 'Lookback Period' });
    expect(within(group).getByRole('button', { name: '5 years' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(group).getByRole('button', { name: '10 years' }));

    expect(within(group).getByRole('button', { name: '10 years' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: '5 years' })).toHaveAttribute('aria-pressed', 'false');
  });
});
