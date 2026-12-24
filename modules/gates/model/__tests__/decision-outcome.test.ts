import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { calculateAllFinancials } from '@/modules/financials/model';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model';
import { decisionOutcome, gateSnapshot, recycleStages, reviewGate } from '../decision-outcome';

describe('reviewGate', () => {
  it('is the gate that closes the stage', () => {
    expect(reviewGate(makeProject({ stage: 'development', gateNumber: 3 }))).toBe(4);
    expect(reviewGate(makeProject({ stage: 'discovery', gateNumber: 1 }))).toBe(1);
    expect(reviewGate(makeProject({ processVariant: 'lite', stage: 'business-case', gateNumber: 1 }))).toBe(3);
  });

  it('is null where no gate closes the stage, and for killed or completed projects', () => {
    expect(reviewGate(makeProject({ processVariant: 'lite', stage: 'scoping', gateNumber: 1 }))).toBeNull();
    expect(reviewGate(makeProject({ stage: 'launch', gateNumber: 5 }))).toBeNull();
    expect(reviewGate(makeProject({ status: 'killed' }))).toBeNull();
    expect(reviewGate(makeProject({ status: 'completed' }))).toBeNull();
  });
});

describe('decisionOutcome', () => {
  it('Go at Gate 5 in full testing opens launch', () => {
    const project = makeProject({ stage: 'testing', gateNumber: 4, status: 'red-flag' });
    expect(decisionOutcome(project, 'go')).toEqual({ stage: 'launch', gateNumber: 5, status: 'active' });
  });

  it('Go at Gate 3 in lite business case opens development', () => {
    const project = makeProject({ processVariant: 'lite', stage: 'business-case', gateNumber: 1 });
    expect(decisionOutcome(project, 'go')).toEqual({ stage: 'development', gateNumber: 3, status: 'active' });
  });

  it('Go at Gate 3 in xpress business case opens development', () => {
    const project = makeProject({ processVariant: 'xpress', stage: 'business-case', gateNumber: 1 });
    expect(decisionOutcome(project, 'go')).toEqual({ stage: 'development', gateNumber: 3, status: 'active' });
  });

  it('Conditional Go moves the project as a Go does', () => {
    const project = makeProject({ stage: 'development', gateNumber: 3, status: 'red-flag' });
    expect(decisionOutcome(project, 'conditional-go')).toEqual(decisionOutcome(project, 'go'));
    expect(decisionOutcome(project, 'conditional-go')).toEqual({ stage: 'testing', gateNumber: 4, status: 'active' });
  });

  it('Go at Gate 1 in discovery opens scoping, and lifts a hold', () => {
    const project = makeProject({ stage: 'discovery', gateNumber: 1, status: 'on-hold' });
    expect(decisionOutcome(project, 'go')).toEqual({ stage: 'scoping', gateNumber: 1, status: 'active' });
  });

  it('Go at Gate 4 ends a technology-development project: it hands the work on', () => {
    const project = makeProject({ processVariant: 'td', stage: 'development', gateNumber: 3 });
    expect(decisionOutcome(project, 'go')).toEqual({ stage: 'development', gateNumber: 4, status: 'completed' });
  });

  it('Kill and Hold keep the stage and gate', () => {
    const project = makeProject({ stage: 'development', gateNumber: 3 });
    expect(decisionOutcome(project, 'kill')).toEqual({ stage: 'development', gateNumber: 3, status: 'killed' });
    expect(decisionOutcome(project, 'hold')).toEqual({ stage: 'development', gateNumber: 3, status: 'on-hold' });
  });

  it('Recycle returns to the chosen stage at its opening gate, active', () => {
    const project = makeProject({ stage: 'business-case', gateNumber: 2, status: 'on-hold' });
    expect(decisionOutcome(project, 'recycle', 'scoping')).toEqual({ stage: 'scoping', gateNumber: 1, status: 'active' });
    expect(decisionOutcome(project, 'recycle')).toEqual({ stage: 'business-case', gateNumber: 2, status: 'active' });
  });
});

describe('recycleStages', () => {
  it('lists the variant stages up to the current one', () => {
    expect(recycleStages(makeProject({ stage: 'business-case', gateNumber: 2 }))).toEqual(['discovery', 'scoping', 'business-case']);
    expect(recycleStages(makeProject({ processVariant: 'td', stage: 'scoping', gateNumber: 1 }))).toEqual(['discovery', 'scoping']);
  });
});

describe('gateSnapshot', () => {
  it('records the ECV inputs and results the project holds at its gate', () => {
    const project = makeProject();
    const financials = calculateAllFinancials(project.financials, 3);
    const snapshot = gateSnapshot({ ...project, financials }, '2026-12-10T00:00:00.000Z');

    expect(snapshot).toEqual({
      gateNumber: 3,
      capturedAt: '2026-12-10T00:00:00.000Z',
      ecv: financials.ecv,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: financials.pv,
        probabilityCommercialSuccess: financials.probabilityCommercialSuccess,
        probabilityValidationSuccess: financials.probabilityValidationSuccess,
        probabilityDevelopmentSuccess: financials.probabilityDevelopmentSuccess,
        probabilityFeasibilitySuccess: financials.probabilityFeasibilitySuccess,
        commercializationCost: financials.commercializationCost,
        validationCost: financials.validationCost,
        devCost: financials.devCost,
        // Feasibility is behind it at Gate 3, so the formula used none of it.
        feasibilityCost: 0,
      },
      ps: null,
      prismScore: null,
      pi: financials.productivityIndex ?? null,
      resourcesRemaining: financials.resourcesRemaining,
    });
  });

  it('records the costs the ECV was made of: a stage part spent counts what is left', () => {
    const base = makeProject();
    const financials = calculateAllFinancials({ ...base.financials, actualCostByStage: { development: 450_000 } }, 3);
    const { inputs, ecv, resourcesRemaining } = gateSnapshot({ ...base, financials }, '2026-12-10T00:00:00.000Z');
    expect(inputs.devCost).toBe(150_000);
    expect(ecv).toBeCloseTo(1_112_500 + 450_000, 5);
    expect(resourcesRemaining).toBe(1_350_000);
  });

  it('takes Ps and the PRISM score from a complete scorecard, Ps as a fraction', () => {
    const evaluation = {
      id: 'eval-1',
      projectId: 'proj-1',
      name: 'Initial Evaluation',
      mode: 'individual' as const,
      raters: [],
      raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 62.5, ps: 41.2, psModel: 'lookup' as const },
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const snapshot = gateSnapshot(makeProject({ prismEvaluations: [evaluation] }), '2026-12-10T00:00:00.000Z');
    expect(snapshot.ps).toBeCloseTo(0.412);
    expect(snapshot.prismScore).toBe(62.5);
  });

  // Handoff block 5: what a later check of Ps against outcomes needs, frozen at the decision.
  const complete = (criteriaVersion?: number) => ({
    id: 'eval-1',
    projectId: 'proj-1',
    name: 'Gate 3 Review',
    mode: 'individual' as const,
    raters: [],
    raterScores: [],
    calculations: {
      mainScores: { PA: 8, MA: 7, ML: 6, LTS: 7, CNL: 8, TF: 7, EF: 6 },
      scoredCriteria: 7,
      totalScore: 70.6,
      ps: 63.4,
      psModel: 'lookup' as const,
    },
    ...(criteriaVersion === undefined ? {} : { criteriaVersion }),
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  });

  it('keeps the criterion scores, their wording version and the Ps model behind a complete scorecard', () => {
    const snapshot = gateSnapshot(makeProject({ prismEvaluations: [complete(2)] }), '2026-12-10T00:00:00.000Z', DEFAULT_PS_MODEL);
    expect(snapshot.mainScores).toEqual({ PA: 8, MA: 7, ML: 6, LTS: 7, CNL: 8, TF: 7, EF: 6 });
    expect(snapshot.criteriaVersion).toBe(2);
    expect(snapshot.psModel).toEqual(DEFAULT_PS_MODEL);
  });

  it('records scores from the earlier wording as version 1, and nothing of the scorecard while it is incomplete', () => {
    expect(gateSnapshot(makeProject({ prismEvaluations: [complete()] }), '2026-12-10T00:00:00.000Z', DEFAULT_PS_MODEL).criteriaVersion).toBe(1);
    const partial = { ...complete(2), calculations: { mainScores: { PA: 8 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' as const } };
    const snapshot = gateSnapshot(makeProject({ prismEvaluations: [partial] }), '2026-12-10T00:00:00.000Z', DEFAULT_PS_MODEL);
    expect(snapshot).not.toHaveProperty('mainScores');
    expect(snapshot).not.toHaveProperty('criteriaVersion');
    expect(snapshot).not.toHaveProperty('psModel');
  });

  it('copies when the probabilities were last entered, and leaves the key out when they never were', () => {
    const project = makeProject();
    const entered = { ...project, financials: { ...project.financials, probabilitiesSetAt: '2026-12-01T09:00:00.000Z' } };
    expect(gateSnapshot(entered, '2026-12-10T00:00:00.000Z').probabilitiesSetAt).toBe('2026-12-01T09:00:00.000Z');
    expect(gateSnapshot(project, '2026-12-10T00:00:00.000Z')).not.toHaveProperty('probabilitiesSetAt');
  });
});
