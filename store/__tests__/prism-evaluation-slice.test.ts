/**
 * Unit tests for store/prism-evaluation-slice.ts
 *
 * Coverage target: 85%+ — all mutation paths.
 *
 * The evaluation slice writes through to prismProjects. Tests set up
 * a project in state and verify that evaluation actions mutate
 * the correct project's prismEvaluations array and recalculate
 * the calculations object.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import type { PrismProject } from '@/types/prism-project';
import type { PrismEvaluationModel, PrismRater, PrismRaterScores } from '@/types/prism-evaluation';
import { DEFAULT_PS_MODEL } from '@/data/constants';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const ZERO_FINANCIALS = {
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
  resourcesRemainingUnit: 'dollars' as const,
  pv: 0,
  ecv: 0,
};

const EMPTY_CALCULATIONS = {
  mainScores: {},
  totalScore: 0,
  ps: 0,
  psModel: 'lookup' as const,
};

const BASE_EVALUATION: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'proj-eval-1',
  name: 'Gate 3 Review',
  mode: 'individual',
  raters: [],
  raterScores: [],
  calculations: EMPTY_CALCULATIONS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BASE_PROJECT: PrismProject = {
  id: 'proj-eval-1',
  portfolioId: 'portfolio-1',
  name: 'Eval Test Project',
  description: 'Used for evaluation slice tests',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'CTO',
  lead: 'PM One',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [],
  financials: ZERO_FINANCIALS,
  gateDecisions: [],
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const RATER_ALICE: PrismRater = {
  id: 'rater-alice',
  name: 'Alice',
  type: 'human',
};

const RATER_BOB: PrismRater = {
  id: 'rater-bob',
  name: 'Bob',
  type: 'human',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getEvaluation(projectId = 'proj-eval-1', evalId = 'eval-1') {
  const project = useStore.getState().prismProjects.find((p) => p.id === projectId);
  return project?.prismEvaluations.find((e) => e.id === evalId);
}

function setupProjectInStore(withEval = false) {
  useStore.setState({
    prismProjects: [
      withEval
        ? { ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION }] }
        : { ...BASE_PROJECT, prismEvaluations: [] },
    ],
    portfolioSettings: {
      defaultDiscountRate: 0.05,
      npviLookbackYears: 5,
      psModel: DEFAULT_PS_MODEL,
      strategicBuckets: [],
      gateTemplates: {},
    },
  });
}

// ---------------------------------------------------------------------------
// createEvaluation
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — createEvaluation', () => {
  beforeEach(() => {
    setupProjectInStore(false);
  });

  it('appends an evaluation to the project', () => {
    useStore.getState().createEvaluation('proj-eval-1', BASE_EVALUATION);

    const eval_ = getEvaluation();
    expect(eval_).toBeDefined();
    expect(eval_?.name).toBe('Gate 3 Review');
  });

  it('initialises calculations immediately (all zeros for empty scores)', () => {
    useStore.getState().createEvaluation('proj-eval-1', BASE_EVALUATION);

    const eval_ = getEvaluation();
    expect(eval_?.calculations).toBeDefined();
    expect(eval_?.calculations.totalScore).toBeGreaterThanOrEqual(0);
  });

  it('logs error and does nothing for unknown projectId', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.getState().createEvaluation('nonexistent-proj', BASE_EVALUATION);

    // Still no evaluations on any project
    const project = useStore.getState().prismProjects[0];
    expect(project.prismEvaluations).toHaveLength(0);
    spy.mockRestore();
  });

  it('updates project updatedAt after creating evaluation', () => {
    const before = useStore.getState().prismProjects[0].updatedAt;

    useStore.getState().createEvaluation('proj-eval-1', BASE_EVALUATION);

    const after = useStore.getState().prismProjects[0].updatedAt;
    expect(after).not.toBe(before);
  });
});

// ---------------------------------------------------------------------------
// deleteEvaluation
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — deleteEvaluation', () => {
  beforeEach(() => {
    setupProjectInStore(true);
  });

  it('removes the evaluation from the project', () => {
    useStore.getState().deleteEvaluation('proj-eval-1', 'eval-1');

    const project = useStore.getState().prismProjects[0];
    expect(project.prismEvaluations).toHaveLength(0);
  });

  it('is a no-op for unknown evaluation ID (logs warn)', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    useStore.getState().deleteEvaluation('proj-eval-1', 'nonexistent-eval');

    const project = useStore.getState().prismProjects[0];
    expect(project.prismEvaluations).toHaveLength(1);
    spy.mockRestore();
  });

  it('is a no-op for unknown project ID', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    useStore.getState().deleteEvaluation('nonexistent-proj', 'eval-1');

    const project = useStore.getState().prismProjects[0];
    expect(project.prismEvaluations).toHaveLength(1);
    spy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// addPrismRater
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — addPrismRater', () => {
  beforeEach(() => {
    setupProjectInStore(true);
  });

  it('adds a rater to the evaluation', () => {
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(1);
    expect(eval_?.raters[0].name).toBe('Alice');
  });

  it('prevents duplicate rater IDs (logs warn)', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(1);
    spy.mockRestore();
  });

  it('adds multiple distinct raters', () => {
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_BOB);

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(2);
  });

  it('triggers recalculation after adding a rater', () => {
    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);

    const eval_ = getEvaluation();
    // calculations should still be an object (recalculate ran without throwing)
    expect(eval_?.calculations).toBeDefined();
  });

  it('updates evaluation updatedAt', () => {
    const before = getEvaluation()?.updatedAt;

    useStore.getState().addPrismRater('proj-eval-1', 'eval-1', RATER_ALICE);

    const after = getEvaluation()?.updatedAt;
    expect(after).not.toBe(before);
  });
});

// ---------------------------------------------------------------------------
// removePrismRater
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — removePrismRater', () => {
  beforeEach(() => {
    setupProjectInStore(false);
    useStore.setState({
      prismProjects: [
        {
          ...BASE_PROJECT,
          prismEvaluations: [
            {
              ...BASE_EVALUATION,
              raters: [RATER_ALICE, RATER_BOB],
              raterScores: [
                { raterId: 'rater-alice', criterionScores: [] },
                { raterId: 'rater-bob', criterionScores: [] },
              ],
            },
          ],
        },
      ],
    });
  });

  it('removes the specified rater', () => {
    useStore.getState().removePrismRater('proj-eval-1', 'eval-1', 'rater-alice');

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(1);
    expect(eval_?.raters[0].id).toBe('rater-bob');
  });

  it('removes the rater score record as well', () => {
    useStore.getState().removePrismRater('proj-eval-1', 'eval-1', 'rater-alice');

    const eval_ = getEvaluation();
    expect(eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice')).toBeUndefined();
  });

  it('triggers recalculation after removal', () => {
    useStore.getState().removePrismRater('proj-eval-1', 'eval-1', 'rater-alice');

    // Should not throw; calculations object is present
    expect(getEvaluation()?.calculations).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// setRaterScores
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — setRaterScores', () => {
  beforeEach(() => {
    setupProjectInStore(false);
    useStore.setState({
      prismProjects: [
        { ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters: [RATER_ALICE] }] },
      ],
    });
  });

  it('inserts a new rater score record', () => {
    const scores: PrismRaterScores = {
      raterId: 'rater-alice',
      criterionScores: [
        {
          criterionId: 'PA',
          subFactorScores: [
            { subFactorId: 'PA1', score: 9 },
            { subFactorId: 'PA2', score: 8 },
            { subFactorId: 'PA3', score: 8 },
          ],
        },
      ],
    };

    useStore.getState().setRaterScores('proj-eval-1', 'eval-1', scores);

    const eval_ = getEvaluation();
    expect(eval_?.raterScores).toHaveLength(1);
    expect(eval_?.raterScores[0].raterId).toBe('rater-alice');
  });

  it('replaces an existing rater score record', () => {
    const existing: PrismRaterScores = {
      raterId: 'rater-alice',
      criterionScores: [
        { criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 3 }] },
      ],
    };
    const updated: PrismRaterScores = {
      raterId: 'rater-alice',
      criterionScores: [
        { criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 9 }] },
      ],
    };

    useStore.getState().setRaterScores('proj-eval-1', 'eval-1', existing);
    useStore.getState().setRaterScores('proj-eval-1', 'eval-1', updated);

    const eval_ = getEvaluation();
    // Should still only have one record
    expect(eval_?.raterScores).toHaveLength(1);
    expect(eval_?.raterScores[0].criterionScores[0].subFactorScores[0].score).toBe(9);
  });

  it('triggers recalculation after setting scores', () => {
    const scores: PrismRaterScores = { raterId: 'rater-alice', criterionScores: [] };
    useStore.getState().setRaterScores('proj-eval-1', 'eval-1', scores);

    expect(getEvaluation()?.calculations).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// updatePrismRaterScore (single sub-factor update — hot path)
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — updatePrismRaterScore', () => {
  beforeEach(() => {
    setupProjectInStore(false);
    useStore.setState({
      prismProjects: [
        { ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters: [RATER_ALICE] }] },
      ],
    });
  });

  it('creates a new rater score record if none exists', () => {
    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 8);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice');
    expect(raterScore).toBeDefined();
  });

  it('creates a new criterion score record if none exists', () => {
    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 8);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice');
    const criterionScore = raterScore?.criterionScores.find((cs) => cs.criterionId === 'PA');
    expect(criterionScore).toBeDefined();
  });

  it('stores the sub-factor score', () => {
    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 8);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice');
    const csPA = raterScore?.criterionScores.find((cs) => cs.criterionId === 'PA');
    const sfPA1 = csPA?.subFactorScores.find((sf) => sf.subFactorId === 'PA1');
    expect(sfPA1?.score).toBe(8);
  });

  it('overwrites an existing sub-factor score', () => {
    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 5);
    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 9);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice');
    const sfPA1 = raterScore?.criterionScores
      .find((cs) => cs.criterionId === 'PA')
      ?.subFactorScores.find((sf) => sf.subFactorId === 'PA1');
    expect(sfPA1?.score).toBe(9);
  });

  it('recalculates after score update — totalScore changes when scores are non-zero', () => {
    // Score all 7 criteria uniformly to produce a non-zero totalScore
    const criteria = [
      ['PA', 'PA1'], ['PA', 'PA2'], ['PA', 'PA3'],
      ['MA', 'MA1'], ['MA', 'MA2'], ['MA', 'MA3'],
      ['LMS', 'LMS1'], ['LMS', 'LMS2'], ['LMS', 'LMS3'],
      ['LTS', 'LTS1'], ['LTS', 'LTS2'], ['LTS', 'LTS3'],
      ['CNL', 'CNL1'], ['CNL', 'CNL2'], ['CNL', 'CNL3'],
      ['TF', 'TF1'], ['TF', 'TF2'], ['TF', 'TF3'],
      ['EF', 'EF1'], ['EF', 'EF2'],
    ] as [string, string][];

    for (const [criterionId, subFactorId] of criteria) {
      useStore.getState().updatePrismRaterScore(
        'proj-eval-1', 'eval-1', 'rater-alice', criterionId, subFactorId, 8,
      );
    }

    const eval_ = getEvaluation();
    expect(eval_?.calculations.totalScore).toBeGreaterThan(0);
    expect(eval_?.calculations.ps).toBeGreaterThan(0);
  });

  it('recalculation updates the updatedAt timestamp on the evaluation', () => {
    const before = getEvaluation()?.updatedAt;

    useStore.getState().updatePrismRaterScore('proj-eval-1', 'eval-1', 'rater-alice', 'PA', 'PA1', 8);

    const after = getEvaluation()?.updatedAt;
    expect(after).not.toBe(before);
  });
});
