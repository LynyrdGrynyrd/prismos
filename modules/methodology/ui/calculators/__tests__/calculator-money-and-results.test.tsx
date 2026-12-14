import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { EcvGateCalculator } from '../EcvGateCalculator';
import { EcvStandardCalculator } from '../EcvStandardCalculator';
import { NpviCalculator } from '../NpviCalculator';
import { FuzzyPayoffCalculator } from '../FuzzyPayoffCalculator';
import { PrismCalculator } from '../PrismCalculator';
import { ProductivityIndexCalculator } from '../ProductivityIndexCalculator';

/** Money reads as in the project forms, and each result is announced as it changes (C-32). */
describe('calculator money inputs and results', () => {
  it.each([
    ['ECV Standard', EcvStandardCalculator, 'PV — Present Value', '5,000,000', '$1.4M'],
    ['ECV Gate-Specific', EcvGateCalculator, 'S — Payoff (PV of revenues)', '8,000,000', '$1.1M'],
    ['Productivity Index', ProductivityIndexCalculator, 'Expected Commercial Value (ECV)', '2,000,000', '4.0x'],
    ['NPVI', NpviCalculator, 'Total Annual Sales', '50,000,000', '30.0%'],
  ] as const)('%s groups its money digits and announces its result', (_name, Calculator, field, grouped, result) => {
    render(<Calculator />);
    expect(screen.getByLabelText(field)).toHaveValue(grouped);
    const output = screen.getByText(result);
    expect(output.tagName).toBe('OUTPUT');
    expect(output).toHaveAttribute('aria-live', 'polite');
  });

  it('a typed amount still drives the result', async () => {
    const user = userEvent.setup();
    render(<EcvStandardCalculator />);
    const pv = screen.getByLabelText('PV — Present Value');

    await user.clear(pv);
    await user.type(pv, '6,000,000');
    await user.tab();

    expect(pv).toHaveValue('6,000,000');
    expect(screen.getByText('$1.9M')).toBeInTheDocument();
  });

  it('Fuzzy Pay-Off announces the ROV as an NPV changes', () => {
    render(<FuzzyPayoffCalculator />);
    expect(screen.getByText('Real Option Value (ROV)').parentElement?.querySelector('output[aria-live="polite"]')).not.toBeNull();
  });

  it('PRISM announces the total and Ps as a score changes', () => {
    render(<PrismCalculator />);
    expect(screen.getByText(/^Total PRISM Score:/).closest('[aria-live="polite"]')).not.toBeNull();
  });
});

describe('calculator print (C-31)', () => {
  it.each([
    ['ECV Standard', EcvStandardCalculator, 'Copy Values'],
    ['ECV Gate-Specific', EcvGateCalculator, 'Copy Values'],
    ['Productivity Index', ProductivityIndexCalculator, 'Copy Values'],
    ['NPVI', NpviCalculator, 'Copy Values'],
    ['PRISM', PrismCalculator, 'Copy All Scores'],
    ['Fuzzy Pay-Off', FuzzyPayoffCalculator, 'Copy Values'],
  ] as const)('%s keeps its copy button off the printed page', (_name, Calculator, button) => {
    render(<Calculator />);
    expect(screen.getByRole('button', { name: button })).toHaveClass('print:hidden');
  });
});

describe('calculator helper text (C-27)', () => {
  it('the PI calculator has no inner title or tagline', () => {
    render(<ProductivityIndexCalculator />);
    expect(screen.queryByRole('heading', { name: 'Productivity Index Calculator' })).not.toBeInTheDocument();
    expect(screen.queryByText(/PI ranks projects/)).not.toBeInTheDocument();
  });

  it('ECV Gate-Specific says why Gate 1 is off on the button, not in a paragraph', () => {
    render(<EcvGateCalculator />);
    expect(screen.getByRole('button', { name: 'Gate 1' })).toHaveAccessibleDescription('Too early for ECV: use the PRISM scorecard only.');
    expect(screen.queryByText(/Gate 1: Too early/)).not.toBeInTheDocument();
  });
});
