import { Profiler } from 'react';
import { render, renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrismScoringSession } from '../use-prism-scoring-session';
import { useStore } from '@/composition/store';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import type { PrismEvaluationModel, PrismProject, PrismRater } from '@/modules/projects/model';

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

const BASE_EVALUATION: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Initial Evaluation',
  mode: 'individual',
  raters: [{ id: 'rater-1', name: 'Ana', type: 'human' }],
  raterScores: [],
  calculations: {
    mainScores: {},
    scoredCriteria: 0,
    totalScore: null,
    ps: null,
    psModel: 'lookup',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BASE_PROJECT: PrismProject = {
  id: 'proj-1',
  portfolioId: 'portfolio-1',
  name: 'Batch Test Project',
  description: 'Used for PRISM scoring session batching tests',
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
  prismEvaluations: [BASE_EVALUATION],
  financials: ZERO_FINANCIALS,
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** The stored score of one sub-factor for rater-1, read from the store. */
function storedScore(subFactorId: string): number | null | undefined {
  const evaluation = useStore.getState().prismProjects[0]?.prismEvaluations[0];
  const raterScores = evaluation?.raterScores.find((record) => record.raterId === 'rater-1');
  return raterScores?.criterionScores
    .flatMap((criterion) => criterion.subFactorScores)
    .find((subFactor) => subFactor.subFactorId === subFactorId)?.score;
}

const score = (raterId: string, value: number) => ({
  raterId,
  criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: value }] }],
});

// The store's own action, kept before the tests below replace it with a mock.
const createEvaluation = useStore.getState().createEvaluation;

describe('usePrismScoringSession', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetPrismProjectWriteQueueForTests();
    useStore.setState({
      prismProjects: [BASE_PROJECT],
      portfolioSettings: {
        defaultDiscountRate: 0.05,
        npviLookbackYears: 5,
        psModel: { type: 'lookup' },
        strategicBuckets: [],
        gateTemplates: {},
      },
      createEvaluation: vi.fn(),
    });
  });

  afterEach(() => {
    resetPrismProjectWriteQueueForTests();
    vi.useRealTimers();
  });

  // Every visit to an unscored project's PRISM page saved an empty evaluation, which an evaluator's
  // role refused ("Save failed" on load) and which bumped the project for everyone else.
  it('writes nothing on a visit to an unscored project', () => {
    const create = vi.fn();
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [] }], createEvaluation: create });

    renderHook(() => usePrismScoringSession('proj-1'));

    expect(create).not.toHaveBeenCalled();
  });

  it("starts a project's first evaluation, on Cooper's wording, with its first score", () => {
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [] }], createEvaluation });
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => result.current.handleScoreChange('PA', 'PA1', 7));

    const [evaluation] = useStore.getState().prismProjects[0]!.prismEvaluations;
    expect(evaluation).toMatchObject({ criteriaVersion: 2, name: 'Initial Evaluation' });
    expect(result.current.scores).toMatchObject({ PA1: 7 });
  });

  it('a colleague who removes the open card stops the scoring: the next tap lands on no other card', () => {
    const lee: PrismRater = { id: 'lee', name: 'Lee', type: 'human' };
    const evaluation = { ...BASE_EVALUATION, raters: [...BASE_EVALUATION.raters, lee], raterScores: [score('rater-1', 4), score('lee', 8)] };
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [evaluation] }] });
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));
    act(() => result.current.openRaterCard('lee'));
    expect(result.current.mayScore).toBe(true);

    act(() => useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [{ ...evaluation, raters: BASE_EVALUATION.raters, raterScores: [score('rater-1', 4)] }] }] }));
    expect(result.current.mayScore).toBe(false);
    act(() => result.current.openRaterCard('rater-1'));
    expect(result.current.mayScore).toBe(true);
    expect(storedScore('PA1')).toBe(4);
  });

  // UX review 2026-12-15: a tap saved at once, with no way back.
  // Rater-1's evaluation (BASE_PROJECT) starts unscored, so storedScore reads that rater's record.
  it('undoes the last score change: a first score goes back to unscored', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));
    expect(result.current.canUndo).toBe(false);

    act(() => result.current.handleScoreChange('PA', 'PA1', 7));
    expect(storedScore('PA1')).toBe(7);
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());

    expect(storedScore('PA1')).toBeUndefined();
    expect(result.current.scores).not.toHaveProperty('PA1');
    expect(result.current.canUndo).toBe(false);
  });

  // In DB mode every member scored as the evaluation's first rater, so the second one's scores replaced the first's.
  describe('for a signed-in member', () => {
    const entry = () => useStore.getState().prismProjects[0]!.prismEvaluations[0]!;
    const scored = (...raters: PrismRater[]) =>
      useStore.setState({
        prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [{ ...BASE_EVALUATION, raters, raterScores: raters.map((rater) => score(rater.id, 4)) }] }],
      });
    const max: PrismRater = { id: 'rater-max', name: 'Max', type: 'human', userId: 'max' };
    const unowned: PrismRater = { id: 'rater-1', name: 'Primary Rater', type: 'human' };

    beforeEach(() => {
      useStore.setState({ viewer: { id: 'eve', name: 'Eve Evaluator' }, viewerRole: 'evaluator' });
    });
    afterEach(() => {
      useStore.setState({ viewer: null, viewerRole: null });
    });

    it("adds their own entry with their first score, and leaves the others' as they were", () => {
      scored(unowned, max);
      const { result } = renderHook(() => usePrismScoringSession('proj-1'));
      expect(result.current.scores).toEqual({});

      act(() => result.current.handleScoreChange('PA', 'PA1', 8));
      act(() => result.current.handleScoreChange('PA', 'PA1', 9));

      expect(entry().raters).toEqual([unowned, max, { id: expect.any(String), name: 'Eve Evaluator', type: 'human', userId: 'eve' }]);
      expect(entry().raterScores).toEqual([score('rater-1', 4), score('rater-max', 4), score(entry().raters[2]!.id, 9)]);
      expect(result.current.scores).toEqual({ PA1: 9 });

      act(() => result.current.undo());
      expect(result.current.scores).toEqual({ PA1: 8 });
    });

    it("starts a project's first evaluation as themselves", () => {
      useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [] }], createEvaluation });
      const { result } = renderHook(() => usePrismScoringSession('proj-1'));
      act(() => result.current.handleScoreChange('PA', 'PA1', 7));
      expect(entry().raters).toEqual([{ id: expect.any(String), name: 'Eve Evaluator', type: 'human', userId: 'eve' }]);
    });

    it('a director goes on with scores nobody owns, but not with a member\'s', () => {
      useStore.setState({ viewer: { id: 'dana', name: 'Dana Director' }, viewerRole: 'director' });
      scored(max, unowned);
      const { result, rerender } = renderHook(() => usePrismScoringSession('proj-1'));
      act(() => result.current.handleScoreChange('PA', 'PA1', 8));
      expect(entry().raterScores).toEqual([score('rater-max', 4), score('rater-1', 8)]);

      act(() => scored(max));
      rerender();
      act(() => result.current.handleScoreChange('PA', 'PA1', 8));
      expect(entry().raters.map((rater) => rater.userId)).toEqual(['max', 'dana']);
    });
  });

  it('undoes only the last change, back to the score before it', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => result.current.handleScoreChange('PA', 'PA1', 5));
    act(() => result.current.handleScoreChange('PA', 'PA1', 8));
    act(() => result.current.handleScoreChange('MA', 'MA1', 3));
    expect(storedScore('MA1')).toBe(3);
    act(() => result.current.undo());

    expect(storedScore('MA1')).toBeUndefined();
    expect(storedScore('PA1')).toBe(8);
  });

  it('marks a scored evaluation on the earlier wording with its last change, and no other', () => {
    const scored = {
      ...BASE_EVALUATION,
      raterScores: [{ raterId: 'rater-1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 7 }] }] }],
      updatedAt: '2026-03-15T00:00:00.000Z',
    };
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [scored] }] });
    const { result, rerender } = renderHook(() => usePrismScoringSession('proj-1'));
    expect(result.current.earlierWordingUpdatedAt).toBe('2026-03-15T00:00:00.000Z');

    // A score on top of earlier-wording scores leaves the mark: the evaluation mixes both.
    act(() => result.current.handleScoreChange('PA', 'PA2', 8));
    expect(useStore.getState().prismProjects[0]?.prismEvaluations[0]).not.toHaveProperty('criteriaVersion');
    expect(result.current.earlierWordingUpdatedAt).toBeDefined();

    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [{ ...scored, criteriaVersion: 2 }] }] });
    rerender();
    expect(result.current.earlierWordingUpdatedAt).toBeUndefined();
  });

  it('puts an unscored evaluation on the current wording with its first score', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));
    expect(result.current.earlierWordingUpdatedAt).toBeUndefined();

    act(() => result.current.handleScoreChange('PA', 'PA1', 8));

    expect(useStore.getState().prismProjects[0]?.prismEvaluations[0]?.criteriaVersion).toBe(2);
    expect(result.current.earlierWordingUpdatedAt).toBeUndefined();
  });

  it('edits the same evaluation the project page shows when there are two', () => {
    const older = { ...BASE_EVALUATION, id: 'eval-older' };
    useStore.setState({ prismProjects: [{ ...BASE_PROJECT, prismEvaluations: [older, BASE_EVALUATION] }] });

    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    expect(result.current.activeEvalId).toBe('eval-1');
  });

  it('writes a click to the store at once, with the recalculated score', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => {
      for (const subFactorId of ['PA1', 'PA2', 'PA3']) result.current.handleScoreChange('PA', subFactorId, 8);
    });

    expect(storedScore('PA1')).toBe(8);
    expect(result.current.scores['PA1']).toBe(8);
    expect(result.current.openCard.calculations).toMatchObject({ scoredCriteria: 1, mainScores: { PA: 8 }, totalScore: null });
    expect(useStore.getState().prismProjects[0]?.prismEvaluations[0]?.calculations).toEqual(
      result.current.openCard.calculations,
    );
  });

  it('commits once per click', () => {
    const commits: string[] = [];
    let session: ReturnType<typeof usePrismScoringSession> | undefined;
    function Probe() {
      session = usePrismScoringSession('proj-1');
      return null;
    }
    render(
      <Profiler id="scoring" onRender={(_id, phase) => commits.push(phase)}>
        <Probe />
      </Profiler>,
    );
    commits.length = 0;

    act(() => {
      session?.handleScoreChange('PA', 'PA1', 8);
    });
    // Past the 250 ms buffer this hook used to hold, and past the save, which draws nothing.
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(commits).toEqual(['update']);
  });

  it('keeps the last click on a sub-factor', () => {
    const { result } = renderHook(() => usePrismScoringSession('proj-1'));

    act(() => {
      result.current.handleScoreChange('PA', 'PA1', 5);
      result.current.handleScoreChange('PA', 'PA1', 9);
      result.current.handleScoreChange('MA', 'MA1', 7);
    });

    expect(storedScore('PA1')).toBe(9);
    expect(storedScore('MA1')).toBe(7);
    expect(result.current.scores).toMatchObject({ PA1: 9, MA1: 7 });
  });
});
