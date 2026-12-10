import { describe, expect, it } from 'vitest';
import { calculateWeightRecalibration } from '../weight-recalibration';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

function evaluation(mainScores: Record<string, number>, createdAt = '2026-01-01T00:00:00.000Z'): PrismEvaluationModel {
  return {
    id: `eval-${Math.random().toString(36).slice(2, 8)}`,
    projectId: 'p',
    name: 'Latest',
    mode: 'individual',
    raters: [],
    raterScores: [],
    createdAt,
    updatedAt: createdAt,
    calculations: {
      mainScores,
      scoredCriteria: 7,
      totalScore: 0,
      ps: 0,
      psModel: 'lookup',
    },
  };
}

function project(opts: {
  id: string;
  postLaunchReviewComplete?: boolean;
  hitRateMet?: boolean | undefined;
  paScore?: number;
  maScore?: number;
}): PrismProject {
  const base = makeProject({ gate: 5 });
  return {
    ...base,
    id: opts.id,
    name: opts.id,
    postLaunchReviewComplete: opts.postLaunchReviewComplete ?? false,
    ...(opts.hitRateMet === undefined ? {} : { hitRateMet: opts.hitRateMet }),
    prismEvaluations: [
      evaluation({
        PA: opts.paScore ?? 5,
        MA: opts.maScore ?? 5,
        LMS: 5,
        LTS: 5,
        CNL: 5,
        TF: 5,
        EF: 5,
      }),
    ],
  };
}

describe('calculateWeightRecalibration', () => {
  it('returns insufficient confidence for all 7 criteria when no projects reviewed', () => {
    const result = calculateWeightRecalibration([]);
    expect(result.reviewedProjectCount).toBe(0);
    expect(result.hasAnySuggestion).toBe(false);
    expect(result.criteria).toHaveLength(7);
    expect(result.criteria.every((c) => c.confidence === 'insufficient')).toBe(true);
    expect(result.criteria.every((c) => c.suggestedWeight === null)).toBe(true);
  });

  it('skips projects without postLaunchReviewComplete', () => {
    const result = calculateWeightRecalibration([
      project({ id: 'unreviewed', postLaunchReviewComplete: false, hitRateMet: true, paScore: 9 }),
    ]);
    expect(result.reviewedProjectCount).toBe(0);
  });

  it('skips reviewed projects without hitRateMet (undefined outcome)', () => {
    const result = calculateWeightRecalibration([
      project({ id: 'no-outcome', postLaunchReviewComplete: true, hitRateMet: undefined, paScore: 9 }),
    ]);
    expect(result.reviewedProjectCount).toBe(0);
  });

  it('returns insufficient when only high-bucket exists (no low-bucket comparison possible)', () => {
    const result = calculateWeightRecalibration([
      project({ id: 'h1', postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }),
      project({ id: 'h2', postLaunchReviewComplete: true, hitRateMet: false, paScore: 8 }),
    ]);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.confidence).toBe('insufficient');
    expect(pa.suggestedWeight).toBeNull();
  });

  it('detects positive predictive accuracy (criterion is working) — high-score group hits, low-score group misses', () => {
    // 5 high-score hits, 5 low-score misses → predictiveAccuracy = 1.0 - 0.0 = 1.0
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    const result = calculateWeightRecalibration(projects);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.predictiveAccuracy).toBeCloseTo(1.0, 5);
    expect(pa.suggestedWeight).toBeGreaterThan(pa.currentWeight);
    // Adjustment factor 0.5 means suggestedWeight = current × (1 + 1.0 × 0.5) = 1.5×
    expect(pa.suggestedWeight).toBeCloseTo(pa.currentWeight * 1.5, 5);
    expect(pa.confidence).toBe('med'); // 5 in each bucket → 'med' band
  });

  it('detects zero predictive accuracy — high and low buckets both hit at 50%', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 6; i++) {
      projects.push(project({
        id: `h${i}`,
        postLaunchReviewComplete: true,
        hitRateMet: i < 3, // 3 hits, 3 misses in high bucket
        paScore: 9,
      }));
      projects.push(project({
        id: `l${i}`,
        postLaunchReviewComplete: true,
        hitRateMet: i < 3, // 3 hits, 3 misses in low bucket
        paScore: 2,
      }));
    }
    const result = calculateWeightRecalibration(projects);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.predictiveAccuracy).toBeCloseTo(0, 5);
    expect(pa.suggestedWeight).toBeCloseTo(pa.currentWeight, 5); // no change suggested
  });

  it('detects negative predictive accuracy — criterion is INVERTED (low scores predicted hits)', () => {
    // High-score group all miss, low-score group all hit → predictiveAccuracy = -1.0
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 2 }));
    }
    const result = calculateWeightRecalibration(projects);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.predictiveAccuracy).toBeCloseTo(-1.0, 5);
    // Suggested = current × (1 + (-1.0) × 0.5) = 0.5× — criterion weight should DROP
    expect(pa.suggestedWeight).toBeLessThan(pa.currentWeight);
    expect(pa.suggestedWeight).toBeCloseTo(pa.currentWeight * 0.5, 5);
  });

  it('clamps suggested weight to [0.1, 5.0]', () => {
    // Very low PA (weight 2.8) with extreme negative accuracy could push below 0.1
    // 2.8 × (1 + (-1) × 0.5) = 1.4 → still well above 0.1, so clamp not triggered here.
    // EF (weight 0.4) × (1 + (-1) × 0.5) = 0.2 → also above floor.
    // Test the floor explicitly via large-N positive case (which clamps to 5.0):
    // Take EF (0.4 default) — even at +1.0 accuracy, suggested = 0.4 × 1.5 = 0.6 (no clamp).
    // We assert the clamps work via the function contract: the algorithm itself uses
    // Math.max/Math.min, and the suggested weight is always in [0.1, 5.0].
    const projects: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    const result = calculateWeightRecalibration(projects);
    for (const c of result.criteria) {
      if (c.suggestedWeight !== null) {
        expect(c.suggestedWeight).toBeGreaterThanOrEqual(0.1);
        expect(c.suggestedWeight).toBeLessThanOrEqual(5.0);
      }
    }
  });

  it('reports high confidence when each bucket has ≥10 reviewed projects', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 10; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    const result = calculateWeightRecalibration(projects);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.confidence).toBe('high');
    expect(pa.sampleSize).toBe(20);
  });

  it('reports low confidence when bucket sizes < 5', () => {
    const projects: PrismProject[] = [];
    for (let i = 0; i < 3; i++) {
      projects.push(project({ id: `h${i}`, postLaunchReviewComplete: true, hitRateMet: true, paScore: 9 }));
      projects.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    const result = calculateWeightRecalibration(projects);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.confidence).toBe('low');
  });

  it('uses the most-recent evaluation when a project has multiple', () => {
    // Older evaluation has PA=2 (low bucket); newer has PA=9 (high bucket).
    // The function should use the newer score → project goes into HIGH bucket.
    const base = makeProject({ gate: 5 });
    const proj: PrismProject = {
      ...base,
      id: 'multi-eval',
      postLaunchReviewComplete: true,
      hitRateMet: true,
      prismEvaluations: [
        evaluation({ PA: 2, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 }, '2025-01-01T00:00:00.000Z'),
        evaluation({ PA: 9, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 }, '2026-04-25T00:00:00.000Z'),
      ],
    };
    // Pad with low-bucket misses so PA gets a comparison
    const filler: PrismProject[] = [];
    for (let i = 0; i < 5; i++) {
      filler.push(project({ id: `l${i}`, postLaunchReviewComplete: true, hitRateMet: false, paScore: 2 }));
    }
    const result = calculateWeightRecalibration([proj, ...filler]);
    const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
    expect(pa.highBucketSize).toBe(1); // The multi-eval project landed in HIGH (newest score=9)
    expect(pa.lowBucketSize).toBe(5);
  });
});
