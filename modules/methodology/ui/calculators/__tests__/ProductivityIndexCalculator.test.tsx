import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ProductivityIndexCalculator } from '../ProductivityIndexCalculator';

/** The rating label under "Rating". */
function rating(): Element | null {
  return screen.getByText('Rating').nextElementSibling;
}

describe('ProductivityIndexCalculator', () => {
  it.each([
    ['100000', 'Poor', 'text-red-700', 'dark:text-red-400'],
    ['400000', 'Fair', 'text-amber-700', 'dark:text-amber-400'],
    ['1000000', 'Good', 'text-green-700', 'dark:text-green-400'],
    ['2000000', 'Best-in-class', 'text-green-700', 'dark:text-green-400'],
  ])('rates an ECV of %s as %s in text that passes 4.5:1 in both themes (C-12)', async (ecv, label, light, dark) => {
    const user = userEvent.setup();
    render(<ProductivityIndexCalculator />);
    const input = screen.getByLabelText('Expected Commercial Value (ECV)');
    await user.clear(input);
    await user.type(input, ecv);

    expect(rating()).toHaveTextContent(label);
    expect(rating()).toHaveClass(light, dark);
  });
});
