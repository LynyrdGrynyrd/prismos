import { useState } from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { MATERIALS_SET } from '@/composition/demo/materials-set';
import { useStore } from '@/composition/store';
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

const projectWith = (financials: ProjectFinancials) => ({ gateNumber: 3, stage: 'development' as const, trackType: 'commercial' as const, financials });

/** The form over financials that take each edit, as the store does. */
function renderForm(overrides: Partial<ProjectFinancials> = {}) {
  const onUpdate = vi.fn();
  function Harness() {
    const [financials, setFinancials] = useState<ProjectFinancials>({ ...baseFinancials, ...overrides });
    return (
      <FinancialsForm
        project={projectWith(financials)}
        gate={3}
        onUpdate={(patch) => {
          onUpdate(patch);
          setFinancials((current) => ({ ...current, ...patch }));
        }}
        onUpdateStored={vi.fn()}
        onEditCashFlows={vi.fn()}
      />
    );
  }
  render(<Harness />);
  return onUpdate;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FinancialsForm', () => {
  it('renders Pc label as "Pc (commercial success)" — never as "Ps"', () => {
    renderForm();
    // The label should contain "commercial"
    const pcLabel = screen.getByText(/Pc \(commercial success/);
    expect(pcLabel).toBeInTheDocument();
    // Verify Pc label includes "commercial" not "overall"
    expect(pcLabel.textContent).toContain('commercial');
    expect(pcLabel.textContent).not.toContain('overall');
  });

  it('asks for the costs, the cash flows and the chances, each under its own section title', () => {
    renderForm();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Costs ($)', 'Cash Flows After Launch ($)', 'Chances of Success',
    ]);
    expect(screen.getByLabelText('Pc (commercial success, not Ps, %)')).toBeInTheDocument();
  });

  it('shows derived Pt = Pd x Pv as read-only', () => {
    renderForm();
    expect(screen.getByText(/Pt = Pd x Pv/)).toBeInTheDocument();
    const ptDisplay = screen.getByTestId('pt-display');
    // Pt = 0.7 * 0.8 = 0.56
    expect(ptDisplay.textContent).toBe('56.0%');
  });

  it('shows derived Ps (Pc × Pt) as read-only', () => {
    renderForm();
    expect(screen.getByText('Ps (Pc × Pt)')).toBeInTheDocument();
    const psDisplay = screen.getByTestId('ps-derived-display');
    // Ps = 0.6 * 0.56 = 0.336
    expect(psDisplay.textContent).toBe('33.6%');
  });

  it('has separate Pd, Pv, Pc, Pf input fields', () => {
    renderForm();
    expect(screen.getByText(/Pd \(development/)).toBeInTheDocument();
    expect(screen.getByText(/Pv \(validation/)).toBeInTheDocument();
    expect(screen.getByText(/Pc \(commercial/)).toBeInTheDocument();
    expect(screen.getByText(/Pf \(feasibility/)).toBeInTheDocument();
  });

  it('saves a typed "2,000,000" as the number 2000000 when the field is left, and only that field', async () => {
    const user = userEvent.setup();
    const onUpdate = renderForm({ devCost: 1400000 });
    const devCost = screen.getByLabelText('Development estimate (D, $)');
    expect(devCost).toHaveValue('1,400,000');
    await user.clear(devCost);
    await user.type(devCost, '2,000,000');
    await user.tab();
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ devCost: 2000000 });
    expect(devCost).toHaveValue('2,000,000');
  });

  it('saves nothing for a field that was only visited, or typed back to what it was', async () => {
    const user = userEvent.setup();
    const onUpdate = renderForm({ probabilitiesSetAt: '2026-12-01T00:00:00.000Z' });
    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
    await user.click(pc);
    await user.tab();
    await user.clear(pc);
    await user.type(pc, '60');
    await user.tab();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  // The save of one field comes back as new financials while the next field is being typed.
  it('keeps a field being typed when new financials come in', async () => {
    const user = userEvent.setup();
    const props = { gate: 3, onUpdate: vi.fn(), onUpdateStored: vi.fn(), onEditCashFlows: vi.fn() };
    const { rerender } = render(<FinancialsForm project={projectWith(baseFinancials)} {...props} />);
    const devCost = screen.getByLabelText('Development estimate (D, $)');
    await user.clear(devCost);
    await user.type(devCost, '2,000,000');

    rerender(<FinancialsForm project={projectWith({ ...baseFinancials, commercializationCost: 750000 })} {...props} />);

    expect(devCost).toHaveValue('2,000,000');
    expect(screen.getByLabelText('Launch estimate (C, $)')).toHaveValue('750,000');
    await user.tab();
    expect(props.onUpdate).toHaveBeenLastCalledWith({ devCost: 2000000 });
  });

  // Owner, 2026-12-15: probabilities and the discount rate are typed as percents and stored as fractions.
  it('shows probabilities and the discount rate as percents and saves a typed percent as a fraction', async () => {
    const user = userEvent.setup();
    const onUpdate = renderForm({ probabilityDevelopmentSuccess: 0.625 });

    expect(screen.getByLabelText('Pd (development success, %)')).toHaveValue(62.5);
    expect(screen.getByLabelText('Discount rate (risk-free, %)')).toHaveValue(5);

    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
    await user.clear(pc);
    await user.type(pc, '65');
    const rate = screen.getByLabelText('Discount rate (risk-free, %)');
    await user.clear(rate);
    await user.type(rate, '8');
    await user.tab();

    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 0.65 }));
    expect(onUpdate).toHaveBeenLastCalledWith({ discountRate: 0.08 });
  });

  // Found on the deploy preview, 2026-12-15: a cleared probability was read as 0 and saved, dropping the ECV.
  it('says a cleared probability needs a value, and saves nothing for it', async () => {
    const user = userEvent.setup();
    const onUpdate = renderForm();
    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');

    await user.clear(pc);
    await user.tab();

    expect(pc).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a percent from 0 to 100')).toBeInTheDocument();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('takes a later stored value into a field that was edited and saved', async () => {
    const user = userEvent.setup();
    const props = { gate: 3, onUpdate: vi.fn(), onUpdateStored: vi.fn(), onEditCashFlows: vi.fn() };
    const { rerender } = render(<FinancialsForm project={projectWith(baseFinancials)} {...props} />);
    const pd = screen.getByLabelText('Pd (development success, %)');
    await user.clear(pd);
    await user.type(pd, '50');
    await user.tab();
    expect(props.onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ probabilityDevelopmentSuccess: 0.5 }));

    rerender(<FinancialsForm project={projectWith({ ...baseFinancials, probabilityDevelopmentSuccess: 0.5 })} {...props} />);
    rerender(<FinancialsForm project={projectWith({ ...baseFinancials, probabilityDevelopmentSuccess: 0.3 })} {...props} />);

    expect(pd).toHaveValue(30);
  });

  it("shows an invalid field's error, keeps what was typed, and still saves the others", async () => {
    const user = userEvent.setup();
    const onUpdate = renderForm();
    const pc = screen.getByLabelText(/Pc \(commercial success/);
    await user.clear(pc);
    await user.type(pc, '150');
    await user.tab();

    expect(pc).toHaveAttribute('aria-invalid', 'true');
    expect(pc).toHaveAccessibleDescription('Enter a percent from 0 to 100');
    expect(onUpdate).not.toHaveBeenCalled();

    const launch = screen.getByLabelText('Launch estimate (C, $)');
    await user.clear(launch);
    await user.type(launch, '250');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith({ commercializationCost: 250 });
    expect(pc).toHaveValue(150);
    expect(pc).toHaveAttribute('aria-invalid', 'true');

    await user.clear(pc);
    await user.type(pc, '70');
    await user.tab();
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ probabilityCommercialSuccess: 0.7 }));
    expect(pc).not.toHaveAttribute('aria-invalid');
  });

  it('drops an invalid entry once an estimate gives the field a value', async () => {
    const user = userEvent.setup();
    renderForm();
    const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
    await user.clear(pc);
    await user.type(pc, '150');
    await user.click(screen.getByRole('button', { name: 'Estimate Pc' }));
    const dialog = screen.getByRole('dialog', { name: 'Estimate Pc' });
    await user.click(within(dialog).getByRole('radio', { name: 'Somewhat Superior Product' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Moderate Leverage, Somewhat Familiar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Use 36.9%' }));

    expect(pc).toHaveValue(36.9);
    expect(pc).not.toHaveAttribute('aria-invalid');
  });

  // A later check of the estimates must tell an entered value from the default.
  describe('when the probabilities were entered', () => {
    it('stamps the save of a changed probability with the time', async () => {
      const user = userEvent.setup();
      const onUpdate = renderForm();

      const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
      await user.clear(pc);
      await user.type(pc, '65');
      await user.tab();

      const [patch] = onUpdate.mock.lastCall as [{ probabilitiesSetAt?: string }];
      expect(patch.probabilitiesSetAt).toBeDefined();
      expect(Number.isNaN(Date.parse(patch.probabilitiesSetAt ?? ''))).toBe(false);
    });

    it('takes a 50% typed over the 50% a new project starts with as an answer, once', async () => {
      const user = userEvent.setup();
      const onUpdate = renderForm({ probabilityCommercialSuccess: 0.5 });
      const pc = screen.getByLabelText('Pc (commercial success, not Ps, %)');
      const retype = async () => {
        await user.clear(pc);
        await user.type(pc, '50');
        await user.tab();
      };
      await retype();
      expect(onUpdate).toHaveBeenCalledExactlyOnceWith({ probabilityCommercialSuccess: 0.5, probabilitiesSetAt: expect.any(String) });
      await retype();
      expect(onUpdate).toHaveBeenCalledOnce();
    });

    it('does not stamp a save that changes only a cost', async () => {
      const user = userEvent.setup();
      const onUpdate = renderForm();

      const dev = screen.getByLabelText('Development estimate (D, $)');
      await user.clear(dev);
      await user.type(dev, '900');
      await user.tab();

      expect(onUpdate).toHaveBeenCalled();
      expect(onUpdate.mock.lastCall?.[0]).not.toHaveProperty('probabilitiesSetAt');
    });

    // Review of PR 2: Pd from Estimate Pt (Pt / Pv) has more decimals than the field shows.
    it('does not stamp a cost save when a stored probability is finer than the field shows', async () => {
      const user = userEvent.setup();
      const onUpdate = renderForm({ probabilityDevelopmentSuccess: 0.63125 });

      const dev = screen.getByLabelText('Development estimate (D, $)');
      await user.clear(dev);
      await user.type(dev, '900');
      await user.tab();

      expect(onUpdate).toHaveBeenCalled();
      expect(onUpdate.mock.lastCall?.[0]).not.toHaveProperty('probabilitiesSetAt');
    });

    it('stamps Pd and Pv taken from the Pt estimate', async () => {
      const user = userEvent.setup();
      const onUpdate = renderForm();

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
      const onUpdate = renderForm();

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
      const onUpdate = renderForm();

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
      renderForm();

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

    it.each(['Estimate Pc', 'Estimate Pt'])('%s hands focus back to its button', async (name) => {
      const user = userEvent.setup();
      renderForm();

      await user.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('dialog', { name })).toBeInTheDocument();
      await user.keyboard('{Escape}');

      await waitFor(() => expect(screen.getByRole('button', { name })).toHaveFocus());
    });

    it("lists each Table 1 level's printed bullets", async () => {
      const user = userEvent.setup();
      renderForm();

      await user.click(screen.getByRole('button', { name: 'Estimate Pc' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pc' });
      expect(within(dialog).getAllByRole('listitem')).toHaveLength(21);
      expect(within(dialog).getByText('We have little/no market knowledge here')).toBeInTheDocument();
    });

    it('shows how this portfolio fared in Development and Testing above Table 2, once a project has finished one', async () => {
      const user = userEvent.setup();
      const { projects, gateReviews } = MATERIALS_SET;
      useStore.setState({ isHydrated: true, isGateReviewsHydrated: true, isPostLaunchReviewsHydrated: true, prismProjects: [], gateReviews: [], postLaunchReviews: [] });
      renderForm();
      await user.click(screen.getByRole('button', { name: 'Estimate Pt' }));
      const dialog = screen.getByRole('dialog', { name: 'Estimate Pt' });
      expect(within(dialog).queryByText('This portfolio')).toBeNull();

      act(() => useStore.setState({ prismProjects: projects, gateReviews }));
      const counts = within(dialog).getByRole('group', { name: 'This portfolio' });
      // Business Case has finished projects too, but Pt says nothing about it.
      expect(within(counts).getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent])).toEqual([
        ['Development', '4 went in: 2 got through, 2 still in it'],
        ['Testing', '2 went in: 1 got through, 1 still in it'],
      ]);
      expect(counts.compareDocumentPosition(within(dialog).getByRole('toolbar', { name: 'Technical "Gap"' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(await axe(dialog)).toHaveNoViolations();
    });

    it('says Pv must be at least Pt, and uses nothing until it is', async () => {
      const user = userEvent.setup();
      renderForm();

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
