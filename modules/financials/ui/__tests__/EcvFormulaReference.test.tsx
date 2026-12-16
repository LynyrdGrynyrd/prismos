import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { GATE_2_PAYOFF_NOTE } from '@/modules/financials/model';
import { EcvFormulaReference } from '../EcvFormulaReference';

const FINANCIALS: ProjectFinancials = {
  devCost: 600000,
  commercializationCost: 500000,
  validationCost: 700000,
  feasibilityCost: 0,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.9,
  probabilityDevelopmentSuccess: 0.625,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 1800000,
  resourcesRemainingUnit: 'dollars',
  pv: 8000000,
  ecv: 1112500,
};

describe('EcvFormulaReference', () => {
  // Owner, 2026-12-15: probabilities are percents on the Financials tab, so here too (they were 0.625).
  it('shows the probabilities it plugs in as percents, as the inputs above it are', async () => {
    const user = userEvent.setup();
    const { container } = render(<EcvFormulaReference gateNumber={3} financials={FINANCIALS} />);
    await user.click(screen.getByRole('button', { name: /ECV Formula Reference/ }));

    const text = container.textContent ?? '';
    for (const line of ['Pc (commercial) = 60.0%', 'Pd (development) = 62.5%', 'Pv (validation) = 80.0%', 'Pf (feasibility) = 90.0%', 'Pt = Pd x Pv = 50.0%']) {
      expect(text).toContain(line);
    }
    expect(text).not.toMatch(/= 0\.\d{3}/);
  });

  // Owner's ruling, 2026-12-15: keep S × Ps × Pf at Gate 2, and say wherever the formula is printed
  // that Cooper (2023, p.86) prints the payoff term without Pf.
  it('says beside the formulas that Cooper prints the Gate 2 payoff term without Pf', async () => {
    const user = userEvent.setup();
    render(<EcvFormulaReference gateNumber={2} financials={FINANCIALS} />);
    await user.click(screen.getByRole('button', { name: /ECV Formula Reference/ }));

    expect(screen.getByText(GATE_2_PAYOFF_NOTE)).toBeInTheDocument();
    expect(GATE_2_PAYOFF_NOTE).toBe('Cooper (2023, p.86) prints the Gate 2 payoff term as S × Ps, without Pf. PrismOS applies Pf to it, as Cooper does to the C, V and D terms.');
    expect(screen.getByText('Feasibility, development, validation and launch remain.')).toBeInTheDocument();
  });

  // Gate 3 opens Development (stage-gate-map.ts), so development, validation and launch all remain.
  it('says what remains at Gate 3', async () => {
    const user = userEvent.setup();
    render(<EcvFormulaReference gateNumber={3} financials={FINANCIALS} />);
    await user.click(screen.getByRole('button', { name: /ECV Formula Reference/ }));

    expect(screen.getByText('Development, validation and launch remain. Ps = Pc × Pt, Pt = Pd × Pv.')).toBeInTheDocument();
    expect(screen.queryByText(/Post-scoping|Post-ideation/)).toBeNull();
  });
});
