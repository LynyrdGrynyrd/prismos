/**
 * Unit tests for modules/financials/state/prism-financial-slice.ts
 *
 * Coverage: updateFinancials, the Robo-Picker fixture and the gate-specific ECV dispatch.
 *
 * Key invariants tested:
 * - ECV recalculates after every financial mutation
 * - Gate-specific ECV changes when gateNumber changes
 * - PV is derived from cashFlows + discountRate
 * - Pc ≠ Ps — probabilityCommercialSuccess is the Pc input, not Ps
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '@/composition/store/index';
import type { PrismProject } from '@/modules/projects/model';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';

// ---------------------------------------------------------------------------
// Robo-Picker fixture (mandatory Cooper regression guard)
// ECV Gate 3 = $1,112.5K
// Inputs: S=$8,000K, Pd=0.625, Pv=0.80, Pc=0.60, D=$600K, V=$700K, C=$500K
// Formula: ECV = S×Ps - C×Pt - V×Pd - D
//   Pt = Pd×Pv = 0.625×0.80 = 0.50
//   Ps = Pc×Pt = 0.60×0.50 = 0.30
//   ECV = 8000×0.30 - 500×0.50 - 700×0.625 - 600 = 2400 - 250 - 437.5 - 600 = 1112.5
// ---------------------------------------------------------------------------

const ROBO_PICKER_FINANCIALS: ProjectFinancials = {
  devCost: 600,                       // D = $600K
  commercializationCost: 500,         // C = $500K
  validationCost: 700,                // V = $700K
  feasibilityCost: 0,
  discountRate: 0.0,                  // No discounting — S = raw payoff
  cashFlows: [{ year: 0, amount: 8_000 }], // S = $8,000K at year 0
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.625,  // Pd
  probabilityValidationSuccess: 0.80,    // Pv
  probabilityCommercialSuccess: 0.60,    // Pc (NOT Ps)
  resourcesRemaining: 1_300,
  resourcesRemainingUnit: 'dollars',
  pv: 0,
  ecv: 0,
};

const ZERO_FINANCIALS: ProjectFinancials = {
  devCost: 0,
  commercializationCost: 0,
  validationCost: 0,
  feasibilityCost: 0,
  discountRate: 0.05,
  cashFlows: [],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 100_000,
  resourcesRemainingUnit: 'dollars',
  pv: 0,
  ecv: 0,
};

const BASE_PROJECT: PrismProject = {
  id: 'fin-proj-1',
  portfolioId: 'portfolio-1',
  name: 'Financial Test Project',
  description: 'Used for financial slice tests',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'CFO',
  lead: 'Finance Lead',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: ZERO_FINANCIALS,
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

// ---------------------------------------------------------------------------
// Setup helper
// ---------------------------------------------------------------------------

function setupProject(overrides: Partial<PrismProject> = {}) {
  useStore.setState({
    prismProjects: [{ ...BASE_PROJECT, ...overrides }],
    portfolioSettings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: DEFAULT_PS_MODEL,
      strategicBuckets: [],
      gateTemplates: {},
    },
  });
}

function getProject(): PrismProject {
  return useStore.getState().prismProjects[0]!;
}

// ---------------------------------------------------------------------------
// updateFinancials
// ---------------------------------------------------------------------------

describe('prism-financial-slice — updateFinancials', () => {
  beforeEach(() => setupProject());

  it('merges patch into financials', () => {
    useStore.getState().updateFinancials('fin-proj-1', { devCost: 500_000 });

    expect(getProject().financials.devCost).toBe(500_000);
  });

  it('recalculates PV when cashFlows are updated', () => {
    useStore.getState().updateFinancials('fin-proj-1', {
      cashFlows: [{ year: 1, amount: 1_100 }],
      discountRate: 0.10,
    });

    // PV = 1100 / (1 + 0.10)^1 ≈ 1000
    expect(getProject().financials.pv).toBeCloseTo(1_000, 0);
  });

  it('recalculates ECV after probability inputs change', () => {
    useStore.getState().updateFinancials('fin-proj-1', {
      cashFlows: [{ year: 0, amount: 8_000 }],
      devCost: 600,
      commercializationCost: 500,
      validationCost: 700,
      discountRate: 0.0,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.80,
      probabilityCommercialSuccess: 0.60,
    });

    // Gate 3 ECV ≈ 1112.5 (Robo-Picker fixture)
    expect(getProject().financials.ecv).toBeCloseTo(1_112.5, 0);
  });

  it('updates project updatedAt', () => {
    const before = getProject().updatedAt;
    useStore.getState().updateFinancials('fin-proj-1', { devCost: 1 });

    expect(getProject().updatedAt).not.toBe(before);
  });

  it('logs error and does nothing for unknown project ID', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    useStore.getState().updateFinancials('nonexistent', { devCost: 999 });

    expect(getProject().financials.devCost).toBe(0);
    spy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// Robo-Picker mandatory regression fixture
// ---------------------------------------------------------------------------

describe('prism-financial-slice — Robo-Picker ECV fixture (Cooper, 2019)', () => {
  beforeEach(() => {
    setupProject({ gateNumber: 3, financials: ZERO_FINANCIALS });
  });

  it('Gate 3 ECV = $1,112.5K for published Robo-Picker inputs', () => {
    useStore.getState().updateFinancials('fin-proj-1', ROBO_PICKER_FINANCIALS);

    // ECV should match published figure within $1K rounding
    expect(getProject().financials.ecv).toBeCloseTo(1_112.5, 0);
  });
});

// ---------------------------------------------------------------------------
// Gate-specific ECV changes when gateNumber changes
// ---------------------------------------------------------------------------

describe('prism-financial-slice — gate-specific ECV dispatch', () => {
  const SHARED_FINANCIALS: ProjectFinancials = {
    ...ZERO_FINANCIALS,
    cashFlows: [{ year: 0, amount: 8_000 }],
    discountRate: 0.0,
    devCost: 600,
    commercializationCost: 500,
    validationCost: 700,
    feasibilityCost: 400,
    probabilityDevelopmentSuccess: 0.625,
    probabilityValidationSuccess: 0.80,
    probabilityCommercialSuccess: 0.60,
    probabilityFeasibilitySuccess: 0.70,
  };

  it('Gate 3 ECV differs from Gate 5 ECV for same inputs', () => {
    setupProject({ gateNumber: 3, financials: { ...SHARED_FINANCIALS, discountRate: 0.1 } });
    useStore.getState().updateFinancials('fin-proj-1', { discountRate: 0 });
    const ecvG3 = getProject().financials.ecv;

    // Switch to Gate 5
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, gateNumber: 5, financials: { ...SHARED_FINANCIALS, discountRate: 0.1 } }],
    });
    useStore.getState().updateFinancials('fin-proj-1', { discountRate: 0 });
    const ecvG5 = getProject().financials.ecv;

    expect(ecvG3).not.toBeCloseTo(ecvG5!, 0);
  });

  it('Gate 5 ECV = S × Pc - C', () => {
    // S = 8000 (PV at rate 0), Pc = 0.60, C = 500
    // ECV = 8000 × 0.60 - 500 = 4800 - 500 = 4300
    setupProject({ gateNumber: 5, financials: { ...SHARED_FINANCIALS, discountRate: 0.1 } });
    useStore.getState().updateFinancials('fin-proj-1', { discountRate: 0 });

    expect(getProject().financials.ecv).toBeCloseTo(4_300, 0);
  });

  it('Gate 1 has no ECV (too early)', () => {
    setupProject({ stage: 'discovery', gateNumber: 1, financials: { ...SHARED_FINANCIALS, discountRate: 0.1 } });
    useStore.getState().updateFinancials('fin-proj-1', { discountRate: 0 });

    expect(getProject().financials.ecv).toBeNull();
  });
});
