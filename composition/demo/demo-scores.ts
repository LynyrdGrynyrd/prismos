import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { PrismRaterScores } from '@/modules/projects/model/prism-evaluation';

/** Criterion scores in PRISM_CRITERIA order: PA, MA, LMS, LTS, CNL, TF, EF. */
export type Scores = readonly [number, number, number, number, number, number, number];

/**
 * How far each sub-factor sits from its criterion score, for the criteria whose sub-factors took
 * Cooper's wording with a new meaning (P-14): LMS and CNL in sub-factor order, EF as [EF1, EF2].
 * Each set keeps the criterion's weighted mean, so every total and Ps stays as it was. LTS keeps
 * one score per criterion: its old guidance already described Cooper's three sub-factors (plant,
 * engineering and R&D, know-how), so only the names changed.
 */
export type Spread = Partial<Record<'LMS' | 'CNL' | 'EF', readonly number[]>>;

/** One rater's sub-factor scores: each criterion score, spread across its sub-factors. */
export function raterScores(raterId: string, scores: Scores, spread: Spread = {}): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.map((criterion, i) => {
      const score = scores[i];
      if (score === undefined) throw new Error(`Demo data: ${raterId} has no score for ${criterion.id}`);
      const offsets = spread[criterion.id as keyof Spread] ?? [];
      const drift = criterion.subFactors.reduce((sum, sub, j) => sum + sub.weight * (offsets[j] ?? 0), 0);
      if (drift !== 0) throw new Error(`Demo data: the ${criterion.id} spread moves the criterion score`);
      return {
        criterionId: criterion.id,
        subFactorScores: criterion.subFactors.map((sub, j) => {
          const subScore = score + (offsets[j] ?? 0);
          if (subScore < 0 || subScore > 10) throw new Error(`Demo data: ${raterId} scores ${sub.id} ${subScore}`);
          return { subFactorId: sub.id, score: subScore };
        }),
      };
    }),
  };
}
