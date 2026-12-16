import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { GATE_2_PAYOFF_NOTE } from '@/modules/financials/model';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { EcvGateCalculator } from '../EcvGateCalculator';
import { EcvStandardCalculator } from '../EcvStandardCalculator';

describe('ECV calculator results', () => {
  it('colors the standard ECV by its sign and shows NO_VALUE without an input', () => {
    render(<EcvStandardCalculator />);
    expect(screen.getByText('Expected Commercial Value')).toBeInTheDocument();
    expect(screen.getByText('$1.4M')).toHaveClass('text-success');

    fireEvent.change(screen.getByLabelText('PV — Present Value'), { target: { value: '0' } });
    expect(screen.getByText('-$1.1M')).toHaveClass('text-destructive');

    fireEvent.change(screen.getByLabelText('Pts — Overall Probability of Success (%)'), { target: { value: '' } });
    expect(screen.getByText(NO_VALUE)).toHaveClass('text-muted-foreground');
  });

  // Gate 2 opens the Business Case stage (stage-gate-map.ts), as Gates 3-5 open the stages they name.
  // Owner's ruling, 2026-12-15: the formula keeps Pf on S, and says Cooper (2023, p.86) prints it without.
  it('names Gate 2 by the stage it opens and notes the printed payoff term', async () => {
    const user = userEvent.setup();
    render(<EcvGateCalculator />);
    expect(screen.queryByText(GATE_2_PAYOFF_NOTE)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Gate 2' }));
    expect(screen.getByText('Gate 2 — Business Case — Expected Commercial Value')).toBeInTheDocument();
    expect(screen.getByText(GATE_2_PAYOFF_NOTE)).toBeInTheDocument();
    expect(screen.getByLabelText('S — Payoff (PV of earnings)')).toBeInTheDocument();
  });

  it('shows the Gate 3 Robo-Picker ECV under the gate label', () => {
    render(<EcvGateCalculator />);
    expect(screen.getByText('Gate 3 — Development — Expected Commercial Value')).toBeInTheDocument();
    expect(screen.getByText('$1.1M')).toHaveClass('text-success');
    expect(screen.getAllByRole('button', { name: 'Copy Values' })).toHaveLength(1);
  });

  // Owner, 2026-12-15: probabilities are typed as percents, as on the project's Financials tab.
  it('takes probabilities as percents and shows the derived ones as percents', () => {
    render(<EcvGateCalculator />);
    expect(screen.getByLabelText('Pc — Commercial success probability (%)')).toHaveValue(60);
    expect(screen.getByLabelText('Pd — Development success probability (%)')).toHaveValue(62.5);
    expect(screen.getByText('50.0%')).toBeInTheDocument();
    expect(screen.getByText('30.0%')).toBeInTheDocument();
  });

  // Gates 2 and 3 are written in Pt and Ps; at Gate 4 development has passed (Pc × Pv), at Gate 5 only Pc is left.
  it('derives Pt and Ps at Gates 2 and 3 only', async () => {
    const user = userEvent.setup();
    render(<EcvGateCalculator />);
    for (const gate of [2, 3, 4, 5]) {
      await user.click(screen.getByRole('button', { name: `Gate ${gate}` }));
      const shown = screen.queryByText('Derived Probabilities') !== null;
      expect({ gate, shown }).toEqual({ gate, shown: gate <= 3 });
      if (shown) {
        expect(screen.getByText('Pt = Pd × Pv').nextSibling).toHaveTextContent('50.0%');
        expect(screen.getByText('Ps = Pc × Pt').nextSibling).toHaveTextContent('30.0%');
      }
    }
  });

  it('exposes the selected gate as pressed, in a group named Gate (C-14)', async () => {
    const user = userEvent.setup();
    render(<EcvGateCalculator />);
    const group = screen.getByRole('group', { name: 'Gate' });
    expect(within(group).getByRole('button', { name: 'Gate 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'Gate 4' })).toHaveAttribute('aria-pressed', 'false');

    await user.click(within(group).getByRole('button', { name: 'Gate 4' }));

    expect(within(group).getByRole('button', { name: 'Gate 4' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'Gate 3' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('defines Pts as the page does: the overall probability of success (C-23)', async () => {
    const user = userEvent.setup();
    render(<EcvStandardCalculator />);
    expect(screen.getByLabelText('Pts — Overall Probability of Success (%)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Copy Values' }));

    expect(await navigator.clipboard.readText()).toContain('Pts (overall probability of success): 50%');
  });
});
