import { render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import 'vitest-axe/extend-expect';
import { describe, expect, it } from 'vitest';
import { EcvDashboard } from '../EcvDashboard';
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
  cashFlows: [{ year: 1, amount: 2000 }],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  probabilityTechnicalSuccess: 0.56,
  probabilityOverallSuccess: 0.336,
  resourcesRemaining: 400,
  resourcesRemainingUnit: 'dollars',
  pv: 1904.76,
  ecv: 200,
  ecvTwoFactor: 180,
  riskReturnRatio: 0.25,
  productivityIndex: 0.5,
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('EcvDashboard', () => {
  it('shows "Too early for ECV" at Gate 1 with scorecard guidance', () => {
    render(<EcvDashboard financials={baseFinancials} gateNumber={1} />);
    expect(screen.getByText('Too early for ECV')).toBeInTheDocument();
    expect(screen.getByText(/PRISM scorecard only/)).toBeInTheDocument();
  });

  it('shows gate-specific ECV card at Gate 3', () => {
    render(<EcvDashboard financials={baseFinancials} gateNumber={3} />);
    expect(screen.getByText(/Gate-Specific ECV/)).toBeInTheDocument();
    expect(screen.getAllByText(/Gate 3/).length).toBeGreaterThanOrEqual(1);
  });

  it('shows all four metric cards at Gate 3', () => {
    render(<EcvDashboard financials={baseFinancials} gateNumber={3} />);
    expect(screen.getByText(/Gate-Specific ECV/)).toBeInTheDocument();
    expect(screen.getByText('ECV Two-Factor')).toBeInTheDocument();
    expect(screen.getByText('Risk-Return Ratio')).toBeInTheDocument();
    expect(screen.getByText(/Productivity Index/)).toBeInTheDocument();
  });

  it('PI card explicitly mentions "resources remaining"', () => {
    render(<EcvDashboard financials={baseFinancials} gateNumber={3} />);
    expect(screen.getByText(/resources remaining/)).toBeInTheDocument();
  });

  it('shows N/A for undefined metrics', () => {
    const fin: ProjectFinancials = {
      ...baseFinancials,
      ecvTwoFactor: undefined,
      riskReturnRatio: undefined,
      productivityIndex: undefined,
    };
    render(<EcvDashboard financials={fin} gateNumber={3} />);
    const naElements = screen.getAllByText('N/A');
    expect(naElements.length).toBe(3);
  });

  it('uses color + icon (never color-only) for each metric card', () => {
    const { container } = render(
      <EcvDashboard financials={baseFinancials} gateNumber={3} />,
    );
    // Each card should have an SVG icon
    const svgs = container.querySelectorAll('svg[aria-hidden="true"]');
    // At least 4 icons (one per card)
    expect(svgs.length).toBeGreaterThanOrEqual(4);
  });

  it('passes vitest-axe accessibility check', async () => {
    const { container } = render(
      <EcvDashboard financials={baseFinancials} gateNumber={3} />,
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('passes vitest-axe for Gate 1 state', async () => {
    const { container } = render(
      <EcvDashboard financials={baseFinancials} gateNumber={1} />,
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
