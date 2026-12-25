import { describe, expect, it } from 'vitest';
import type { GateReviewRecord } from '../gate-review';
import { approvedBaseline, finalReviewVerdicts, hasLessons, launchedOutcomeCounts, standingReview, withReviewType, type PostLaunchReview, type StoredPostLaunchReview } from '../post-launch-review';

function review(id: string, gateNumber: number, decision: GateReviewRecord['decision'], reviewDate: string, ecv: number | null): GateReviewRecord {
  return {
    id,
    projectId: 'p',
    gateNumber,
    reviewDate,
    attendees: [],
    deliverables: [],
    decision,
    rationale: decision,
    mustMeet: [],
    shouldMeet: [],
    snapshot: {
      gateNumber,
      capturedAt: `${reviewDate}T12:00:00Z`,
      ecv,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 1,
        probabilityCommercialSuccess: 1,
        probabilityValidationSuccess: 1,
        probabilityDevelopmentSuccess: 1,
        probabilityFeasibilitySuccess: 1,
        commercializationCost: 0,
        validationCost: 0,
        devCost: 0,
        feasibilityCost: 0,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    createdAt: `${reviewDate}T12:00:00Z`,
    updatedAt: `${reviewDate}T12:00:00Z`,
  };
}

describe('approvedBaseline', () => {
  it('takes the ECV the Gate 3 Go approved, over a later Go', () => {
    const reviews = [
      review('g4', 4, 'go', '2026-03-01', 2_000_000),
      review('g3', 3, 'go', '2025-09-01', 1_500_000),
      review('g2', 2, 'go', '2025-03-01', 900_000),
    ];
    expect(approvedBaseline(reviews)).toEqual({ ecv: 1_500_000, gate: 3 });
  });

  it('takes the latest Go when there is no Gate 3 Go', () => {
    const reviews = [
      review('g3-recycle', 3, 'recycle', '2025-10-01', 1_200_000),
      review('g2', 2, 'go', '2025-03-01', 900_000),
      review('g4', 4, 'go', '2026-03-01', 2_000_000),
      review('g5-hold', 5, 'hold', '2026-06-01', 2_400_000),
    ];
    expect(approvedBaseline(reviews)).toEqual({ ecv: 2_000_000, gate: 4 });
  });

  it('takes the ECV a Conditional Go approved', () => {
    const reviews = [review('g2', 2, 'go', '2025-03-01', 900_000), review('g3', 3, 'conditional-go', '2025-09-01', 1_500_000)];
    expect(approvedBaseline(reviews)).toEqual({ ecv: 1_500_000, gate: 3 });
  });

  it('takes the latest Gate 3 Go when a recycled project passed the gate twice', () => {
    const reviews = [review('again', 3, 'go', '2026-05-01', 1_800_000), review('first', 3, 'go', '2025-09-01', 1_500_000)];
    expect(approvedBaseline(reviews)).toEqual({ ecv: 1_800_000, gate: 3 });
  });

  it('gives nothing without a Go that carries an ECV', () => {
    expect(approvedBaseline([])).toBeNull();
    expect(approvedBaseline([review('g1', 1, 'go', '2025-01-01', null), review('g3', 3, 'kill', '2025-06-01', 100)])).toBeNull();
  });
});

describe('withReviewType', () => {
  const legacy: StoredPostLaunchReview = {
    id: 'plr-1',
    projectId: 'done',
    metFinancialObjectives: true,
    reviewedBy: 'R',
    reviewedAt: '2025-06-01',
    createdAt: '2025-06-01T00:00:00Z',
    updatedAt: '2025-06-01T00:00:00Z',
  };

  it('reads a review saved by an older version as Final when its project is completed, else Initial', () => {
    expect(withReviewType(legacy, new Set(['done']))).toMatchObject({ reviewType: 'final' });
    expect(withReviewType({ ...legacy, projectId: 'open' }, new Set(['done']))).toMatchObject({ reviewType: 'initial' });
  });

  it('keeps a stored review type', () => {
    expect(withReviewType({ ...legacy, reviewType: 'initial' }, new Set(['done']))).toMatchObject({ reviewType: 'initial' });
  });
});

// Handoff block 5: a project's commercial outcome is the verdict of its Final post-launch review;
// an Initial review, held months earlier, resolves nothing.
describe('finalReviewVerdicts', () => {
  const review = (projectId: string, reviewType: 'initial' | 'final', met: boolean, reviewedAt: string): PostLaunchReview => ({
    id: `plr-${projectId}-${reviewedAt}`,
    projectId,
    reviewType,
    metFinancialObjectives: met,
    reviewedBy: 'Board',
    reviewedAt,
    createdAt: reviewedAt,
    updatedAt: reviewedAt,
  });

  it("takes each project's latest Final review and ignores Initial ones", () => {
    const verdicts = finalReviewVerdicts([
      review('a', 'initial', true, '2026-01-10'),
      review('a', 'final', false, '2026-09-01'),
      review('b', 'final', true, '2026-03-01'),
      review('b', 'final', false, '2026-08-01'),
      review('c', 'initial', true, '2026-05-01'),
    ]);

    expect(verdicts).toEqual(new Map([['a', false], ['b', false]]));
  });

  it('orders Final reviews by review date, not by list order or creation time', () => {
    const later = { ...review('a', 'final', true, '2026-09-01'), createdAt: '2026-01-01' };
    const earlier = { ...review('a', 'final', false, '2026-03-01'), createdAt: '2026-10-01' };
    expect(finalReviewVerdicts([later, earlier]).get('a')).toBe(true);
  });

  it('has no verdict without a Final review', () => {
    expect(finalReviewVerdicts([]).size).toBe(0);
  });
});

// Report 32: the portfolio's own row beside the published launched-product success rates.
describe('launchedOutcomeCounts', () => {
  const project = (id: string, trackType: 'commercial' | 'technology-development' | 'ai-adoption' = 'commercial') => ({ id, trackType });

  it('counts product projects with a Final verdict, and those that met their objectives', () => {
    const verdicts = new Map([['a', true], ['b', false], ['c', true]]);
    expect(launchedOutcomeCounts([project('a'), project('b'), project('c'), project('d')], verdicts)).toEqual({ succeeded: 2, resolved: 3 });
  });

  it('leaves AI-adoption projects out, as every product count does', () => {
    const verdicts = new Map([['a', true], ['ai', true]]);
    expect(launchedOutcomeCounts([project('a'), project('ai', 'ai-adoption')], verdicts)).toEqual({ succeeded: 1, resolved: 1 });
  });

  it('counts nothing without a verdict, and no verdict for a project not in the list', () => {
    expect(launchedOutcomeCounts([project('a')], new Map())).toEqual({ succeeded: 0, resolved: 0 });
    expect(launchedOutcomeCounts([], new Map([['gone', true]]))).toEqual({ succeeded: 0, resolved: 0 });
  });
});

describe('standingReview', () => {
  const own = (id: string, reviewType: 'initial' | 'final', reviewedAt: string, projectId = 'p') =>
    ({ id, projectId, reviewType, metFinancialObjectives: true, reviewedBy: 'R', reviewedAt, createdAt: reviewedAt, updatedAt: reviewedAt }) satisfies PostLaunchReview;

  it("is the project's latest Final review, whatever was entered after it", () => {
    const reviews = [own('f1', 'final', '2026-05-01'), own('i', 'initial', '2026-09-01'), own('f2', 'final', '2026-06-01'), own('other', 'final', '2026-12-01', 'q')];
    expect(standingReview(reviews, 'p')?.id).toBe('f2');
  });

  it('is the latest Initial one until there is a Final, and none without a review', () => {
    expect(standingReview([own('i2', 'initial', '2026-09-01'), own('i1', 'initial', '2026-05-01')], 'p')?.id).toBe('i2');
    expect(standingReview([], 'p')).toBeNull();
  });

  it('has lessons once any is written', () => {
    const bare = own('i', 'initial', '2026-09-01');
    expect(hasLessons({ ...bare, lessonTags: [] })).toBe(false);
    expect(hasLessons({ ...bare, retrospectiveNotes: 'Sample earlier.' })).toBe(true);
    expect(hasLessons({ ...bare, lessonTags: ['timeline'] })).toBe(true);
  });
});
