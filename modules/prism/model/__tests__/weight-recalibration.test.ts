import { describe, expect, it } from 'vitest';
import { MIN_BUCKET, calculateWeightRecalibration } from '../weight-recalibration';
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

function project(opts: { id: string; paScore?: number; maScore?: number }): PrismProject {
  const base = makeProject({ gate: 5 });
  return {
    ...base,
    id: opts.id,
    name: opts.id,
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

/** `count` projects scoring PA high that met their objectives, and `count` scoring it low that did not. */
function polarized(count: number, highMet = true, lowMet = false) {
  const projects: PrismProject[] = [];
  const verdicts = new Map<string, boolean>();
  for (let i = 0; i < count; i++) {
    projects.push(project({ id: `h${i}`, paScore: 9 }), project({ id: `l${i}`, paScore: 2 }));
    verdicts.set(`h${i}`, highMet).set(`l${i}`, lowMet);
  }
  return { projects, verdicts };
}

const pa = (result: ReturnType<typeof calculateWeightRecalibration>) => result.criteria.find((c) => c.criterionId === 'PA')!;
/** The suggested set: a criterion without a suggestion enters at its current weight, scaled like the rest. */
const total = (result: ReturnType<typeof calculateWeightRecalibration>) => {
  const pa = result.criteria.find((c) => c.criterionId === 'PA')!;
  const scale = (pa.suggestedWeight ?? pa.currentWeight) / (pa.currentWeight * (1 + (pa.predictiveAccuracy ?? 0) * 0.5));
  return result.criteria.reduce((sum, c) => sum + (c.suggestedWeight ?? c.currentWeight * scale), 0);
};

describe('calculateWeightRecalibration', () => {
  it('suggests nothing with no reviewed projects', () => {
    const result = calculateWeightRecalibration([], new Map());
    expect(result.reviewedProjectCount).toBe(0);
    expect(result.hasAnySuggestion).toBe(false);
    expect(result.criteria).toHaveLength(7);
    expect(result.criteria.every((c) => c.suggestedWeight === null && c.predictiveAccuracy === null)).toBe(true);
  });

  // Handoff block 5: the tab counted an Initial review's verdict, months before the outcome.
  it('counts only projects with a Final review verdict, whatever the project itself records', () => {
    const reviewedOnTheProject = { ...project({ id: 'initial-only', paScore: 9 }), postLaunchReviewComplete: true, hitRateMet: true };
    expect(calculateWeightRecalibration([reviewedOnTheProject], new Map()).reviewedProjectCount).toBe(0);
    expect(calculateWeightRecalibration([reviewedOnTheProject], new Map([['initial-only', true]])).reviewedProjectCount).toBe(1);
  });

  // Owner default A5: below 10 a bucket a difference is noise, so no number and no suggestion.
  it(`shows no difference and suggests nothing below ${MIN_BUCKET} projects in a bucket`, () => {
    const { projects, verdicts } = polarized(MIN_BUCKET - 1);
    const result = calculateWeightRecalibration(projects, verdicts);
    expect(pa(result)).toMatchObject({ predictiveAccuracy: null, suggestedWeight: null, highBucketSize: 9, lowBucketSize: 9, highHits: 9, lowHits: 0 });
    expect(result.hasAnySuggestion).toBe(false);
  });

  it('suggests weights from 10 a bucket, scaled so the seven sum to 10', () => {
    const { projects, verdicts } = polarized(MIN_BUCKET);
    const result = calculateWeightRecalibration(projects, verdicts);
    expect(pa(result).predictiveAccuracy).toBeCloseTo(1, 10);
    // PA rises by half (2.8 → 4.2) before scaling; the others keep their weights, then all scale.
    expect(pa(result).suggestedWeight).toBeCloseTo((4.2 * 10) / 11.4, 10);
    expect(pa(result).suggestedWeight).toBeGreaterThan(pa(result).currentWeight);
    expect(total(result)).toBeCloseTo(10, 10);
  });

  // Review of PR 2: scaling gave every criterion a number, even one with no data of its own.
  it('suggests nothing for a criterion without 10 projects a bucket of its own', () => {
    const { projects, verdicts } = polarized(MIN_BUCKET);
    const result = calculateWeightRecalibration(projects, verdicts);
    // Every fixture scores EF 5, between the buckets.
    const ef = result.criteria.find((c) => c.criterionId === 'EF')!;
    expect(ef).toMatchObject({ suggestedWeight: null, predictiveAccuracy: null, highBucketSize: 0, lowBucketSize: 0 });
  });

  it('lowers an inverted criterion (low scores met their objectives)', () => {
    const { projects, verdicts } = polarized(MIN_BUCKET, false, true);
    const result = calculateWeightRecalibration(projects, verdicts);
    expect(pa(result).predictiveAccuracy).toBeCloseTo(-1, 10);
    expect(pa(result).suggestedWeight).toBeLessThan(pa(result).currentWeight);
    expect(total(result)).toBeCloseTo(10, 10);
  });

  it('keeps the weights when the criterion predicts nothing', () => {
    const { projects, verdicts } = polarized(MIN_BUCKET * 2);
    // Half of each bucket met its objectives.
    for (let i = 0; i < MIN_BUCKET; i++) verdicts.set(`h${i}`, false).set(`l${i}`, true);
    const result = calculateWeightRecalibration(projects, verdicts);
    expect(pa(result).predictiveAccuracy).toBeCloseTo(0, 10);
    expect(pa(result).suggestedWeight).toBeCloseTo(pa(result).currentWeight, 10);
  });

  it('counts a score of exactly 7 as high and exactly 4 as low, and neither just inside them', () => {
    const at = (paScore: number) => pa(calculateWeightRecalibration([project({ id: 'p', paScore })], new Map([['p', true]])));
    expect(at(7)).toMatchObject({ highBucketSize: 1, highHits: 1, lowBucketSize: 0 });
    expect(at(6.9)).toMatchObject({ highBucketSize: 0, lowBucketSize: 0 });
    expect(at(4)).toMatchObject({ highBucketSize: 0, lowBucketSize: 1, lowHits: 1 });
    expect(at(4.1)).toMatchObject({ highBucketSize: 0, lowBucketSize: 0 });
  });

  it('uses the most-recent evaluation when a project has multiple', () => {
    // Older evaluation has PA=2 (low bucket); newer has PA=9 (high bucket).
    const base = makeProject({ gate: 5 });
    const proj: PrismProject = {
      ...base,
      id: 'multi-eval',
      prismEvaluations: [
        evaluation({ PA: 2, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 }, '2025-01-01T00:00:00.000Z'),
        evaluation({ PA: 9, MA: 5, LMS: 5, LTS: 5, CNL: 5, TF: 5, EF: 5 }, '2026-04-25T00:00:00.000Z'),
      ],
    };
    const result = calculateWeightRecalibration([proj], new Map([['multi-eval', true]]));
    expect(pa(result).highBucketSize).toBe(1);
    expect(pa(result).lowBucketSize).toBe(0);
  });
});
