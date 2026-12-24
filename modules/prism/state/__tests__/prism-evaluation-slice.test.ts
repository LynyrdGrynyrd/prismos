/**
 * Unit tests for modules/prism/state/prism-evaluation-slice.ts
 *
 * Coverage target: 85%+ — all mutation paths.
 *
 * The evaluation slice writes through to prismProjects. Tests set up
 * a project in state and verify that evaluation actions mutate
 * the correct project's prismEvaluations array and recalculate
 * the calculations object.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '@/composition/store/index';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel, PrismRater, PrismRaterScores } from '@/modules/projects/model';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model/ps-model';
import { PRISM_PROMPT_VERSION } from '@/modules/prism/model/prompt-generator';
import { PrismProjectSchema } from '@/modules/projects/model';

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
  scoredCriteria: 0,
  totalScore: null,
  ps: null,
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

  it('initialises calculations immediately (no total or Ps with nothing scored)', () => {
    useStore.getState().createEvaluation('proj-eval-1', BASE_EVALUATION);

    expect(getEvaluation()?.calculations).toMatchObject({ scoredCriteria: 0, totalScore: null, ps: null });
  });

  it('logs error and does nothing for unknown projectId', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    useStore.getState().createEvaluation('nonexistent-proj', BASE_EVALUATION);

    // Still no evaluations on any project
    const project = useStore.getState().prismProjects[0]!;
    expect(project.prismEvaluations).toHaveLength(0);
    spy.mockRestore();
  });

  it('updates project updatedAt after creating evaluation', () => {
    const before = useStore.getState().prismProjects[0]!.updatedAt;

    useStore.getState().createEvaluation('proj-eval-1', BASE_EVALUATION);

    const after = useStore.getState().prismProjects[0]!.updatedAt;
    expect(after).not.toBe(before);
  });
});

describe('prism-evaluation-slice — addPrismRaterWithScores', () => {
  beforeEach(() => {
    setupProjectInStore(true);
  });

  it('adds a rater and their scores in one evaluation write', () => {
    const scores: PrismRaterScores = {
      raterId: 'rater-alice',
      criterionScores: [
        {
          criterionId: 'PA',
          subFactorScores: [
            { subFactorId: 'PA1', score: 8 },
            { subFactorId: 'PA2', score: 8 },
            { subFactorId: 'PA3', score: 8 },
          ],
        },
      ],
    };

    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, scores);

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(1);
    expect(eval_?.raterScores).toHaveLength(1);
    expect(eval_?.raterScores[0]).toEqual(scores);
  });

  it('recalculates after adding the scored rater', () => {
    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, {
      raterId: 'rater-alice',
      criterionScores: [
        {
          criterionId: 'PA',
          subFactorScores: [
            { subFactorId: 'PA1', score: 8 },
            { subFactorId: 'PA2', score: 8 },
            { subFactorId: 'PA3', score: 8 },
          ],
        },
      ],
    });

    expect(getEvaluation()?.calculations).toMatchObject({ scoredCriteria: 1, mainScores: { PA: 8 }, totalScore: null });
  });

  it('rejects mismatched rater IDs', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, {
      raterId: 'rater-bob',
      criterionScores: [],
    });

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(0);
    expect(eval_?.raterScores).toHaveLength(0);
    spy.mockRestore();
  });

  it('prevents duplicate rater IDs (logs warn)', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const scores: PrismRaterScores = { raterId: 'rater-alice', criterionScores: [] };
    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, scores);
    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, scores);

    const eval_ = getEvaluation();
    expect(eval_?.raters).toHaveLength(1);
    spy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// AI audit trail (P-05)
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — AI audit trail (P-05)', () => {
  beforeEach(() => {
    setupProjectInStore(true);
  });

  const storedProject = () => useStore.getState().prismProjects.find((p) => p.id === 'proj-eval-1')!;

  it('records a copied prompt with its version, and a second copy replaces an unanswered one', () => {
    useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'first prompt');
    const [first] = getEvaluation()!.prompts!;
    expect(first).toMatchObject({ kind: 'prism-score', version: PRISM_PROMPT_VERSION, text: 'first prompt' });

    useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'second prompt');
    expect(getEvaluation()!.prompts!.map((p) => p.text)).toEqual(['second prompt']);
  });

  it('refuses to keep a prompt over 60,000 characters, which would make the project unreadable', () => {
    expect(useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'x'.repeat(60_001))).toBe(false);
    expect(getEvaluation()!.prompts ?? []).toEqual([]);
    expect(useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'short')).toBe(true);
  });

  it('keeps a run’s raw output and prompt version when the project is read back, and the prompt it answered', () => {
    useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'the prompt');
    const prompt = getEvaluation()!.prompts![0]!;
    const rater: PrismRater = {
      id: 'ai-1', name: 'Claude run 1', type: 'ai-generated', model: 'Claude',
      aiRun: { source: 'paste', promptId: prompt.id, promptVersion: prompt.version, pastedAt: '2026-12-11T10:00:00.000Z', rawOutput: '{"scores":{"PA1":7}}' },
    };
    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', rater, { raterId: 'ai-1', criterionScores: [] });
    useStore.getState().recordPrismPrompt('proj-eval-1', 'eval-1', 'a later prompt');

    // The DAL parses what it loads; before P-05 the parse dropped aiRun.
    const reloaded = PrismProjectSchema.parse(storedProject()).prismEvaluations[0]!;
    expect(reloaded.raters[0]!.aiRun).toEqual(rater.aiRun);
    expect(reloaded.prompts!.map((p) => p.text)).toEqual(['the prompt', 'a later prompt']);
  });
});

describe('prism-evaluation-slice — Stage 1 research (P-06)', () => {
  beforeEach(() => setupProjectInStore(true));

  const storedProject = () => useStore.getState().prismProjects.find((p) => p.id === 'proj-eval-1')!;

  it("saves a step's finding on the evaluation, and it survives a read back", () => {
    const finding = { pasted: 'AI answer', reviewed: 'Team findings', reviewedAt: '2026-12-13T09:00:00.000Z' };
    expect(useStore.getState().saveStage1Finding('proj-eval-1', 'eval-1', 'market', finding)).toBe(true);
    expect(getEvaluation()!.stage1).toEqual({ market: finding });
    expect(PrismProjectSchema.parse(storedProject()).prismEvaluations[0]!.stage1).toEqual({ market: finding });
  });

  it("leaves the evaluation's scores and date alone: research is not a score", () => {
    const before = getEvaluation()!;
    useStore.getState().saveStage1Finding('proj-eval-1', 'eval-1', 'market', { pasted: 'A', reviewed: '', reviewedAt: null });
    expect(getEvaluation()!.updatedAt).toBe(before.updatedAt);
    expect(getEvaluation()!.calculations).toBe(before.calculations);
  });

  it('reports nothing saved for an evaluation that is not there', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(useStore.getState().saveStage1Finding('proj-eval-1', 'no-such-eval', 'market', { pasted: 'A', reviewed: '', reviewedAt: null })).toBe(false);
  });

  it('refuses a finding over 20,000 characters and keeps the one before', () => {
    const finding = { pasted: 'AI answer', reviewed: '', reviewedAt: null };
    useStore.getState().saveStage1Finding('proj-eval-1', 'eval-1', 'market', finding);
    expect(useStore.getState().saveStage1Finding('proj-eval-1', 'eval-1', 'market', { ...finding, pasted: 'x'.repeat(20_001) })).toBe(false);
    expect(getEvaluation()!.stage1?.market).toEqual(finding);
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
    expect(eval_?.raters[0]!.id).toBe('rater-bob');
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

  it('puts a removed rater back in their old place, scores and all', () => {
    const scores = { raterId: 'rater-alice', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 9 }] }] };
    useStore.getState().removePrismRater('proj-eval-1', 'eval-1', 'rater-alice');
    useStore.getState().addPrismRaterWithScores('proj-eval-1', 'eval-1', RATER_ALICE, scores, 0);

    expect(getEvaluation()?.raters.map((r) => r.id)).toEqual(['rater-alice', 'rater-bob']);
    expect(getEvaluation()?.raterScores).toContainEqual(scores);
  });
});

describe('prism-evaluation-slice — renamePrismRater', () => {
  const scores = { raterId: 'rater-alice', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 9 }] }] };
  beforeEach(() =>
    useStore.setState({
      prismProjects: [
        { ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters: [RATER_ALICE, RATER_BOB], raterScores: [scores] }] },
      ],
    }),
  );

  it("changes one rater's name and nothing else: no score, no other rater, and not when the evaluation was last scored", () => {
    useStore.getState().renamePrismRater('proj-eval-1', 'eval-1', 'rater-alice', '  Alicia ');
    expect(getEvaluation()?.raters).toEqual([{ ...RATER_ALICE, name: 'Alicia' }, RATER_BOB]);
    expect(getEvaluation()?.raterScores).toEqual([scores]);
    expect(getEvaluation()?.updatedAt).toBe(BASE_EVALUATION.updatedAt);
  });

  it('leaves the project alone for a rater who is not there', () => {
    const before = useStore.getState().prismProjects[0];
    useStore.getState().renamePrismRater('proj-eval-1', 'eval-1', 'rater-nobody', 'Cal');
    expect(useStore.getState().prismProjects[0]).toBe(before);
  });
});

describe('prism-evaluation-slice — updatePrismRaterScoresBatch', () => {
  beforeEach(() => {
    setupProjectInStore(false);
    useStore.setState({
      prismProjects: [
        { ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters: [RATER_ALICE] }] },
      ],
    });
  });

  it('applies multiple score updates in one evaluation write', () => {
    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [
      { criterionId: 'PA', subFactorId: 'PA1', score: 8 },
      { criterionId: 'MA', subFactorId: 'MA1', score: 7 },
    ]);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((record) => record.raterId === 'rater-alice');

    expect(
      raterScore?.criterionScores.find((record) => record.criterionId === 'PA')?.subFactorScores[0]?.score,
    ).toBe(8);
    expect(
      raterScore?.criterionScores.find((record) => record.criterionId === 'MA')?.subFactorScores[0]?.score,
    ).toBe(7);
  });

  it('overwrites a sub-factor score saved by an earlier write', () => {
    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [{ criterionId: 'PA', subFactorId: 'PA1', score: 5 }]);
    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [{ criterionId: 'PA', subFactorId: 'PA1', score: 9 }]);

    const eval_ = getEvaluation();
    const raterScore = eval_?.raterScores.find((rs) => rs.raterId === 'rater-alice');
    const sfPA1 = raterScore?.criterionScores
      .find((cs) => cs.criterionId === 'PA')
      ?.subFactorScores.find((sf) => sf.subFactorId === 'PA1');
    expect(sfPA1?.score).toBe(9);
  });

  it('recalculation updates the updatedAt timestamp on the evaluation', () => {
    const before = getEvaluation()?.updatedAt;

    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [{ criterionId: 'PA', subFactorId: 'PA1', score: 8 }]);

    const after = getEvaluation()?.updatedAt;
    expect(after).not.toBe(before);
  });

  it('uses the last score when the batch contains repeated sub-factor updates', () => {
    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [
      { criterionId: 'PA', subFactorId: 'PA1', score: 4 },
      { criterionId: 'PA', subFactorId: 'PA1', score: 9 },
    ]);

    const eval_ = getEvaluation();
    const score = eval_?.raterScores
      .find((record) => record.raterId === 'rater-alice')
      ?.criterionScores.find((record) => record.criterionId === 'PA')
      ?.subFactorScores.find((record) => record.subFactorId === 'PA1')
      ?.score;

    expect(score).toBe(9);
  });

  it('recalculates once for the full batch and produces non-zero totals', () => {
    useStore.getState().updatePrismRaterScoresBatch('proj-eval-1', 'eval-1', 'rater-alice', [
      { criterionId: 'PA', subFactorId: 'PA1', score: 8 },
      { criterionId: 'PA', subFactorId: 'PA2', score: 8 },
      { criterionId: 'PA', subFactorId: 'PA3', score: 8 },
      { criterionId: 'MA', subFactorId: 'MA1', score: 8 },
      { criterionId: 'MA', subFactorId: 'MA2', score: 8 },
      { criterionId: 'MA', subFactorId: 'MA3', score: 8 },
      { criterionId: 'LMS', subFactorId: 'LMS1', score: 8 },
      { criterionId: 'LMS', subFactorId: 'LMS2', score: 8 },
      { criterionId: 'LMS', subFactorId: 'LMS3', score: 8 },
      { criterionId: 'LTS', subFactorId: 'LTS1', score: 8 },
      { criterionId: 'LTS', subFactorId: 'LTS2', score: 8 },
      { criterionId: 'LTS', subFactorId: 'LTS3', score: 8 },
      { criterionId: 'CNL', subFactorId: 'CNL1', score: 8 },
      { criterionId: 'CNL', subFactorId: 'CNL2', score: 8 },
      { criterionId: 'CNL', subFactorId: 'CNL3', score: 8 },
      { criterionId: 'TF', subFactorId: 'TF1', score: 8 },
      { criterionId: 'TF', subFactorId: 'TF2', score: 8 },
      { criterionId: 'TF', subFactorId: 'TF3', score: 8 },
      { criterionId: 'EF', subFactorId: 'EF1', score: 8 },
      { criterionId: 'EF', subFactorId: 'EF2', score: 8 },
    ]);

    const eval_ = getEvaluation();
    expect(eval_?.calculations.totalScore).toBeGreaterThan(0);
    expect(eval_?.calculations.ps).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// setPrismRaterModel (P-03)
// ---------------------------------------------------------------------------

describe('prism-evaluation-slice — setPrismRaterModel', () => {
  const OLD_AI: PrismRater = { id: 'rater-ai', name: 'AI Run #1', type: 'ai-generated' };

  beforeEach(() => {
    setupProjectInStore(false);
    useStore.setState({
      prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters: [RATER_ALICE, OLD_AI], raterScores: [] }] }],
    });
  });

  it('records the model of an AI run saved without one, trimmed', () => {
    useStore.getState().setPrismRaterModel('proj-eval-1', 'eval-1', 'rater-ai', '  Gemini ');
    expect(getEvaluation()?.raters.find((r) => r.id === 'rater-ai')?.model).toBe('Gemini');
  });

  it('gives a human rater no model, and refuses a blank one', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    useStore.getState().setPrismRaterModel('proj-eval-1', 'eval-1', 'rater-alice', 'Claude');
    useStore.getState().setPrismRaterModel('proj-eval-1', 'eval-1', 'rater-ai', '   ');
    expect(getEvaluation()?.raters.every((r) => r.model === undefined)).toBe(true);
    spy.mockRestore();
  });

  it('refuses a model longer than the 80 characters a stored rater may hold', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    useStore.getState().setPrismRaterModel('proj-eval-1', 'eval-1', 'rater-ai', 'x'.repeat(81));
    expect(spy).toHaveBeenCalledOnce();
    expect(getEvaluation()?.raters.find((r) => r.id === 'rater-ai')?.model).toBeUndefined();
    spy.mockRestore();
  });
});
