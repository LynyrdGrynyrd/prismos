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
    // State tokens, proven 4.5:1 in both themes (app/__tests__/state-tone-contrast.test.ts).
    ['100000', 'Poor', 'text-destructive'],
    ['400000', 'Fair', 'text-warning'],
    ['1000000', 'Good', 'text-success'],
    ['2000000', 'Best-in-class', 'text-success'],
  ])('rates an ECV of %s as %s in text that passes 4.5:1 in both themes (C-12)', async (ecv, label, tone) => {
    const user = userEvent.setup();
    render(<ProductivityIndexCalculator />);
    const input = screen.getByLabelText('Expected Commercial Value (ECV)');
    await user.clear(input);
    await user.type(input, ecv);

    expect(rating()).toHaveTextContent(label);
    expect(rating()).toHaveClass(tone);
  });
});
