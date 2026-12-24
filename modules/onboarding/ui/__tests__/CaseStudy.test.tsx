import { render, screen, within } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';

import { MATERIALS_GATE_REVIEWS, MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { calculateAllFinancials } from '@/modules/financials/model';
import { calculateAllPrism, DEFAULT_PS_MODEL, PS_DISCLAIMER, rankCriteriaByImpact } from '@/modules/prism/model';
import { formatCurrency, formatCurrencyShort } from '@/shared/lib/format-utils';
import { CaseStudy } from '../CaseStudy';

const flagship = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
const reviews = MATERIALS_GATE_REVIEWS.filter((r) => r.projectId === flagship.id);

function value(term: string) {
  return screen.getByText(term, { selector: 'dt' }).nextElementSibling?.textContent;
}

describe('CaseStudy (U-33)', () => {
  it('works the flagship at Gate 4, the gate its formula and labels are written for', () => {
    expect(flagship.gateNumber).toBe(4);
  });

  it('shows the Gate 4 ECV and PI that calculateAllFinancials gives, with the formula filled in', () => {
    render(<CaseStudy project={flagship} reviews={reviews} />);
    const financials = calculateAllFinancials(flagship.financials, 4);
    expect(value('ECV (Gate 4)')).toBe(formatCurrencyShort(financials.ecv!));
    expect(value('PI')).toBe(financials.productivityIndex!.toFixed(2));
    const { pv, probabilityCommercialSuccess: pc, probabilityValidationSuccess: pv2, commercializationCost: c } = financials;
    // Testing has spent $210,000 of its $650,000, so $440,000 is still ahead.
    const v = 440_000;
    expect(screen.getByText(
      `= ${formatCurrency(pv)} × ${pc.toFixed(2)} × ${pv2.toFixed(2)} − ${formatCurrency(c)} × ${pv2.toFixed(2)} − ${formatCurrency(v)} = ${formatCurrency(financials.ecv!)}`,
    )).toBeInTheDocument();
    expect(screen.getByText(
      `PI = ECV ÷ resources remaining = ${formatCurrency(financials.ecv!)} ÷ ${formatCurrency(financials.resourcesRemaining)} = ${financials.productivityIndex!.toFixed(2)}`,
    )).toBeInTheDocument();
  });

  it('shows the PRISM score, Ps and top strengths that calculateAllPrism and rankCriteriaByImpact give, with the Ps disclaimer', () => {
    render(<CaseStudy project={flagship} reviews={reviews} />);
    const prism = calculateAllPrism(flagship.prismEvaluations[0]!, DEFAULT_PS_MODEL);
    expect(value('PRISM score, 3 raters')).toBe(`${prism.totalScore!.toFixed(1)} of 100`);
    expect(value('Ps (PRISM estimate)')).toBe(`${prism.ps!.toFixed(0)}%`);
    const top = rankCriteriaByImpact(prism.mainScores).rows.slice(0, 3);
    const strengths = screen.getByRole('list', { name: 'Top Strengths by Weighted Impact' });
    expect(within(strengths).getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      top.map((r) => `${r.name} (+${r.impact.toFixed(1)})`),
    );
    expect(screen.getByText(PS_DISCLAIMER)).toBeInTheDocument();
  });

  it('lists both gate reviews, the customer stages, and links to the project and the dashboard', () => {
    render(<CaseStudy project={flagship} reviews={reviews} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const history = screen.getByRole('list', { name: 'Gate History' });
    expect(within(history).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/^Gate 3: Go, Dec 10, 2025\. .*4 of 4 deliverables done, 3 of 3 signed off\.$/),
      expect.stringMatching(/^Gate 4: Conditional Go, Aug 12, 2026\. .*3 of 3 deliverables done, 3 of 3 signed off\. Condition: Spec approval at Tier 1 battery-pack supplier, due Feb 15, 2027\.$/),
    ]);
    const customers = screen.getByRole('table', { name: 'Customer Qualification' });
    expect(within(customers).getAllByRole('row').slice(1).map((row) => row.textContent)).toEqual([
      'Tier 1 battery-pack supplierPlant Trial',
      'Connector manufacturerLab Trial',
    ]);
    expect(screen.getByRole('link', { name: 'Open the project' })).toHaveAttribute('href', '/pipeline/proj-hffr-pa6');
    expect(screen.getByRole('link', { name: 'Open the dashboard' })).toHaveAttribute('href', '/dashboard');
  });

  it('has no axe violations', async () => {
    const { container } = render(<CaseStudy project={flagship} reviews={reviews} />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
