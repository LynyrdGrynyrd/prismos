import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { SUCCESS_SCREEN_1992, SUCCESS_SCREEN_DISCLAIMER } from '@/modules/strategy/model';
import { SuccessScreenCalculator } from '../SuccessScreenCalculator';

const CERAM = [79, 46, 69, 43, 40, 53, 91, 93, 26];

function result(name: string) {
  return within(screen.getByRole('group', { name: 'Result' })).getByText(name).nextElementSibling?.textContent;
}

describe('SuccessScreenCalculator', () => {
  it("gives Ceram's score and probability from its nine factor percentiles, with the disclaimer", async () => {
    const user = userEvent.setup();
    const { container } = render(<SuccessScreenCalculator />);

    const inputs = within(screen.getByRole('group', { name: 'Percentile among new-product projects' })).getAllByRole('spinbutton');
    expect(inputs).toHaveLength(9);
    expect(SUCCESS_SCREEN_1992.factors.map((factor) => screen.getByLabelText(factor.name))).toEqual(inputs);

    // No result until every factor has a percentile.
    for (const [i, percentile] of CERAM.slice(0, 8).entries()) await user.type(inputs[i]!, String(percentile));
    expect(result('Product score')).toBe('—');
    expect(result('Success probability')).toBe('—');

    await user.type(inputs[8]!, String(CERAM[8]));
    // Cooper printed 2.53 and 83% for Ceram's mean evaluator.
    expect(result('Product score')).toBe('2.55');
    expect(result('Success probability')).toBe('82%');
    expect(screen.getByText(SUCCESS_SCREEN_DISCLAIMER)).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  // A regression's probability is never 0 or 100%: one that rounds there shows as <1% or >99%.
  it.each([['99', '>99%'], ['1', '<1%']])('shows every factor at the %sth percentile as %s, not certainty', async (percentile, shown) => {
    const user = userEvent.setup();
    render(<SuccessScreenCalculator />);
    for (const input of screen.getAllByRole('spinbutton')) await user.type(input, percentile);
    expect(result('Success probability')).toBe(shown);
  });

  it('shows a score that rounds to zero as 0.00, not -0.00', async () => {
    const user = userEvent.setup();
    render(<SuccessScreenCalculator />);
    // PS = -0.0010.
    for (const [i, percentile] of [41, 50, 50, 51, 50, 50, 50, 50, 50].entries()) await user.type(screen.getAllByRole('spinbutton')[i]!, String(percentile));
    expect(result('Product score')).toBe('0.00');
  });

  it('refuses a percentile outside 1 to 99 and shows no result', async () => {
    const user = userEvent.setup();
    render(<SuccessScreenCalculator />);
    const inputs = screen.getAllByRole('spinbutton');
    for (const [i, percentile] of CERAM.entries()) await user.type(inputs[i]!, String(percentile));
    await user.clear(inputs[0]!);
    await user.type(inputs[0]!, '100');

    expect(inputs[0]).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a percentile from 1 to 99.')).toBeInTheDocument();
    expect(result('Success probability')).toBe('—');
  });
});
