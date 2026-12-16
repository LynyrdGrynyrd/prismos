import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FinancialsForm } from '../FinancialsForm';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const baseFinancials: ProjectFinancials = {
  devCost: 500,
  commercializationCost: 300,
  validationCost: 200,
  feasibilityCost: 100,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  probabilityTechnicalSuccess: 0.56,
  probabilityOverallSuccess: 0.336,
  resourcesRemaining: 400,
  resourcesRemainingUnit: 'dollars',
  pv: 0,
  ecv: 0,
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FinancialsForm', () => {
  it('renders Pc label as "Pc (commercial success)" — never as "Ps"', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    // The label should contain "commercial"
    const pcLabel = screen.getByText(/Pc \(commercial success/);
    expect(pcLabel).toBeInTheDocument();
    // Verify Pc label includes "commercial" not "overall"
    expect(pcLabel.textContent).toContain('commercial');
    expect(pcLabel.textContent).not.toContain('overall');
  });

  // B-19, B-28: a styled div for a title, and helper text the UI rules forbid; the Pc guard moves into its label.
  it('titles itself as a section, with no helper text, and its Pc label says it is not Ps', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Financial Inputs' })).toBeInTheDocument();
    expect(screen.getByLabelText('Pc (commercial success, not Ps, %)')).toBeInTheDocument();
    expect(screen.queryByText(/Risk-free rate|This is NOT Ps|sunk costs excluded/)).toBeNull();
  });

  it('shows derived Pt = Pd x Pv as read-only', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    expect(screen.getByText(/Pt = Pd x Pv/)).toBeInTheDocument();
    const ptDisplay = screen.getByTestId('pt-display');
    // Pt = 0.7 * 0.8 = 0.56
    expect(ptDisplay.textContent).toBe('56.0%');
  });

  it('shows derived Ps (Pc × Pt) as read-only', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    expect(screen.getByText('Ps (Pc × Pt)')).toBeInTheDocument();
    const psDisplay = screen.getByTestId('ps-derived-display');
    // Ps = 0.6 * 0.56 = 0.336
    expect(psDisplay.textContent).toBe('33.6%');
  });

  it('has separate Pd, Pv, Pc, Pf input fields', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    expect(screen.getByText(/Pd \(development/)).toBeInTheDocument();
    expect(screen.getByText(/Pv \(validation/)).toBeInTheDocument();
    expect(screen.getByText(/Pc \(commercial/)).toBeInTheDocument();
    expect(screen.getByText(/Pf \(feasibility/)).toBeInTheDocument();
  });

  it('includes a resources remaining section with "investment yet to be made" label', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    expect(screen.getByText(/investment yet to be made/)).toBeInTheDocument();
  });

  it('renders unit selector with dollars and person-days options', () => {
    render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);
    expect(screen.getByText('Unit')).toBeInTheDocument();
  });

  it('shows money amounts with grouped digits (U-24)', () => {
    render(<FinancialsForm financials={{ ...baseFinancials, devCost: 1400000, resourcesRemaining: 2350000 }} onUpdate={vi.fn()} />);
    expect(screen.getByLabelText('Development Cost (D, $)')).toHaveValue('1,400,000');
    expect(screen.getByLabelText('Amount (investment yet to be made)')).toHaveValue('2,350,000');
  });

  it('saves a typed "2,000,000" as the number 2000000 on blur (U-24)', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    render(<FinancialsForm financials={{ ...baseFinancials, devCost: 1400000 }} onUpdate={onUpdate} />);
    const devCost = screen.getByLabelText('Development Cost (D, $)');
    await user.clear(devCost);
    await user.type(devCost, '2,000,000');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ devCost: 2000000, commercializationCost: 300 }));
    expect(devCost).toHaveValue('2,000,000');
  });

  // The save of one field comes back as new financials while the next field is being typed: the
  // reset that follows must not wipe that typing (e2e money-inputs, lost in 6 of 10 runs).
  it('keeps a field being typed when the saved financials come back', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const before = { ...baseFinancials, devCost: 1400000 };
    const { rerender } = render(<FinancialsForm financials={before} onUpdate={onUpdate} />);
    const devCost = screen.getByLabelText('Development Cost (D, $)');
    await user.clear(devCost);
    await user.type(devCost, '2,000,000');

    rerender(<FinancialsForm financials={{ ...before, commercializationCost: 750000 }} onUpdate={onUpdate} />);

    expect(devCost).toHaveValue('2,000,000');
    expect(screen.getByLabelText('Commercialization Cost (C, $)')).toHaveValue('750,000');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ devCost: 2000000, commercializationCost: 750000 }));
  });

  // Owner, 2026-12-15: probabilities and the discount rate are typed as percents and stored as fractions.
  it('shows probabilities and the discount rate as percents and saves a typed percent as a fraction', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    render(<FinancialsForm financials={{ ...baseFinancials, probabilityDevelopmentSuccess: 0.625 }} onUpdate={onUpdate} />);

    expect(screen.getByLabelText('Pd (development success, %)')).toHaveValue(62.5);
    expect(screen.getByLabelText('Discount Rate (%)')).toHaveValue(5);

    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
    await user.clear(pc);
    await user.type(pc, '65');
    const rate = screen.getByLabelText('Discount Rate (%)');
    await user.clear(rate);
    await user.type(rate, '8');
    await user.tab();

    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 0.65, discountRate: 0.08 }));
  });

  // Found on the deploy preview, 2026-12-15: a cleared probability was read as 0 and saved, dropping the ECV.
  it('says a cleared probability needs a value, and saves nothing for it', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);
    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');

    await user.clear(pc);
    await user.tab();

    expect(pc).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a percent from 0 to 100')).toBeInTheDocument();
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 0 }));
  });

  // A plain number field hands the form a string ("0.5"); after its save, a later change to the stored
  // value must still reach the field, not stay behind as if it were an unsaved edit.
  it('takes a later stored value into a field that was edited and saved', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const { rerender } = render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);
    const pd = screen.getByLabelText('Pd (development success, %)');
    await user.clear(pd);
    await user.type(pd, '50');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ probabilityDevelopmentSuccess: 0.5 }));

    rerender(<FinancialsForm financials={{ ...baseFinancials, probabilityDevelopmentSuccess: 0.5 }} onUpdate={onUpdate} />);
    rerender(<FinancialsForm financials={{ ...baseFinancials, probabilityDevelopmentSuccess: 0.3 }} onUpdate={onUpdate} />);

    expect(pd).toHaveValue(30);
  });

  // B-01: one invalid field made the whole form fail to parse, so no field saved and nothing said why.
  it('shows an invalid field\'s error and still saves the valid fields', async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const { rerender } = render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);
    const pc = screen.getByLabelText(/Pc \(commercial success/);
    await user.clear(pc);
    await user.type(pc, '150');
    await user.tab();

    expect(pc).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a percent from 0 to 100')).toBeInTheDocument();
    expect(onUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 1.5 }));

    const commercialization = screen.getByLabelText('Commercialization Cost (C, $)');
    await user.clear(commercialization);
    await user.type(commercialization, '250');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ commercializationCost: 250 }));
    expect(onUpdate.mock.lastCall?.[0]).not.toHaveProperty('probabilityCommercialSuccess');

    // The save comes back; the invalid field keeps what was typed and its message.
    rerender(<FinancialsForm financials={{ ...baseFinancials, commercializationCost: 250 }} onUpdate={onUpdate} />);
    expect(pc).toHaveValue(150);
    expect(screen.getByText('Enter a percent from 0 to 100')).toBeInTheDocument();

    await user.clear(pc);
    await user.type(pc, '70');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 0.7 }));
    expect(pc).not.toHaveAttribute('aria-invalid', 'true');
  });

  // Handoff block 5: a later check of the estimates must tell an entered value from the default.
  describe('when the probabilities were entered', () => {
    it('stamps the save of a changed probability with the time', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
      await user.clear(pc);
      await user.type(pc, '65');
      await user.tab();

      const [patch] = onUpdate.mock.lastCall as [{ probabilitiesSetAt?: string }];
      expect(patch.probabilitiesSetAt).toBeDefined();
      expect(Number.isNaN(Date.parse(patch.probabilitiesSetAt ?? ''))).toBe(false);
    });

    it('does not stamp a save that changes only a cost', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      const dev = screen.getByLabelText(/Development cost/i);
      await user.clear(dev);
      await user.type(dev, '900');
      await user.tab();

      expect(onUpdate).toHaveBeenCalled();
      expect(onUpdate.mock.lastCall?.[0]).not.toHaveProperty('probabilitiesSetAt');
    });

    // Review of PR 2: Pd from Estimate Pt (Pt / Pv) has more decimals than the field shows.
    it('does not stamp a cost save when a stored probability is finer than the field shows', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={{ ...baseFinancials, probabilityDevelopmentSuccess: 0.63125 }} onUpdate={onUpdate} />);

      const dev = screen.getByLabelText(/Development cost/i);
      await user.clear(dev);
      await user.type(dev, '900');
      await user.tab();

      expect(onUpdate).toHaveBeenCalled();
      expect(onUpdate.mock.lastCall?.[0]).not.toHaveProperty('probabilitiesSetAt');
    });

    it('stamps Pd and Pv taken from the Pt estimate', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pt' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pt' });
      for (const factor of ['Technical "Gap"', 'Project Complexity', 'Technology Skill Base', 'Availability of People & Facilities']) {
        await user.click(within(within(dialog).getByRole('toolbar', { name: factor })).getByRole('button', { name: 'Score 5 of 10' }));
      }
      await user.click(within(dialog).getByRole('button', { name: 'Use Pd and Pv' }));

      expect(onUpdate.mock.lastCall?.[0]).toHaveProperty('probabilitiesSetAt');
    });
  });

  // Cooper (2023), Tables 1 and 2: the owner asked how the probabilities are meant to be chosen.
  describe("estimates from Cooper's tables", () => {
    it('estimates Pc from Table 1 and uses it', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pc' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pc' });
      // Report 32: launched-product rates sit above Table 1's choices.
      const rates = within(dialog).getByRole('table', { name: 'Launched products that succeeded' });
      expect(rates.compareDocumentPosition(within(dialog).getAllByRole('radio')[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      await user.click(within(dialog).getByRole('radio', { name: 'Somewhat Superior Product' }));
      await user.click(within(dialog).getByRole('radio', { name: 'Moderate Leverage, Somewhat Familiar' }));
      await user.click(within(dialog).getByRole('button', { name: 'Use 36.9%' }));

      expect(onUpdate).toHaveBeenLastCalledWith({ probabilityCommercialSuccess: 0.369, probabilitiesSetAt: expect.any(String) });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('estimates Pt from Table 2 and sets Pd = Pt / Pv, with Pv', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pt' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pt' });
      for (const factor of ['Technical "Gap"', 'Project Complexity', 'Technology Skill Base', 'Availability of People & Facilities']) {
        await user.click(within(within(dialog).getByRole('toolbar', { name: factor })).getByRole('button', { name: 'Score 5 of 10' }));
      }
      expect(within(dialog).getByLabelText('Pv (validation success, %)')).toHaveValue(80);
      expect(within(dialog).getByText('50.5%')).toBeInTheDocument();
      expect(within(dialog).getByText('63.1%')).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Use Pd and Pv' }));

      const [patch] = onUpdate.mock.lastCall as [{ probabilityDevelopmentSuccess: number; probabilityValidationSuccess: number }];
      expect(patch.probabilityDevelopmentSuccess).toBeCloseTo(0.63125, 10);
      expect(patch.probabilityValidationSuccess).toBe(0.8);
    });

    // Cooper (2023), journal p.83: the printed titles say both tables apply at the beginning of Development.
    it("titles each dialog with Cooper's printed table title", async () => {
      const user = userEvent.setup();
      render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pc' }));
      expect(screen.getByRole('dialog', { name: 'Estimate Pc' })).toHaveAccessibleDescription(
        'Cooper (2023), Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development.',
      );
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      await user.click(screen.getByRole('button', { name: 'Estimate Pt' }));
      expect(screen.getByRole('dialog', { name: 'Estimate Pt' })).toHaveAccessibleDescription(
        'Cooper (2023), Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development.',
      );
    });

    it("lists each Table 1 level's printed bullets", async () => {
      const user = userEvent.setup();
      render(<FinancialsForm financials={baseFinancials} onUpdate={vi.fn()} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pc' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pc' });
      expect(within(dialog).getAllByRole('listitem')).toHaveLength(21);
      expect(within(dialog).getByText('We have little/no market knowledge here')).toBeInTheDocument();
    });

    it('says Pv must be at least Pt, and uses nothing until it is', async () => {
      const user = userEvent.setup();
      const onUpdate = vi.fn();
      render(<FinancialsForm financials={baseFinancials} onUpdate={onUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Estimate Pt' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pt' });
      for (const factor of ['Technical "Gap"', 'Project Complexity', 'Technology Skill Base', 'Availability of People & Facilities']) {
        await user.click(within(within(dialog).getByRole('toolbar', { name: factor })).getByRole('button', { name: 'Score 10 of 10' }));
      }

      expect(within(dialog).getByRole('alert')).toHaveTextContent('Pv must be at least Pt (95.5%).');
      expect(within(dialog).getByRole('button', { name: 'Use Pd and Pv' })).toBeDisabled();
    });
  });
});
