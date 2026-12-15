import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { EcvGateCalculator } from '../EcvGateCalculator';
import { EcvStandardCalculator } from '../EcvStandardCalculator';
import { NpviCalculator } from '../NpviCalculator';
import { ProductivityIndexCalculator } from '../ProductivityIndexCalculator';
import { AMOUNT_ERROR, POSITIVE_AMOUNT_ERROR, PROBABILITY_ERROR } from '../CalculatorField';

function set(label: RegExp | string, value: string): HTMLElement {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  return input;
}

/** An impossible input is named at its field, and the result shows NO_VALUE until it is fixed (C-13). */
describe('calculator input validation', () => {
  it('ECV Gate-Specific refuses probabilities outside 0-100% and negative costs', async () => {
    const { container } = render(<EcvGateCalculator />);

    const pc = set(/^Pc/, '150');
    const pd = set(/^Pd/, '-2');
    const cost = set(/^D — Development cost/, '-600000');

    for (const input of [pc, pd]) {
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription(PROBABILITY_ERROR);
    }
    expect(cost).toHaveAccessibleDescription(AMOUNT_ERROR);
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();
    expect(screen.queryByText('Derived Probabilities')).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    set(/^Pc/, '60');
    set(/^Pd/, '62.5');
    set(/^D — Development cost/, '600000');
    expect(pc).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('$1.1M')).toBeInTheDocument();
  });

  it('ECV Standard refuses a Pts above 100% and a negative PV', () => {
    render(<EcvStandardCalculator />);

    expect(set(/^Pts/, '500')).toHaveAccessibleDescription(PROBABILITY_ERROR);
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();

    set(/^Pts/, '50');
    expect(set('PV — Present Value', '-1')).toHaveAccessibleDescription(AMOUNT_ERROR);
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();
  });

  it('Productivity Index refuses resources remaining of $0 or less', () => {
    render(<ProductivityIndexCalculator />);

    expect(set('Resources Remaining', '-500000')).toHaveAccessibleDescription(POSITIVE_AMOUNT_ERROR);
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();
    expect(screen.queryByText('Poor')).not.toBeInTheDocument();
  });

  it('NPVI refuses new-product revenue above total sales, and sales of $0 or less', () => {
    render(<NpviCalculator />);

    set('Total Annual Sales', '1000000');
    expect(set(/Revenue from New Products/, '5000000')).toHaveAccessibleDescription('Enter no more than total annual sales.');
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();
    expect(screen.queryByText('Performance Benchmark')).not.toBeInTheDocument();

    set(/Revenue from New Products/, '150000');
    expect(set('Total Annual Sales', '-50000000')).toHaveAccessibleDescription(POSITIVE_AMOUNT_ERROR);
    expect(screen.getByText(NO_VALUE)).toBeInTheDocument();
  });
});
