/**
 * The AI jury (roadmap P-03): AI-PRISM runs from several models, compared with the
 * team, never averaged into the team's score (`calculateAllPrism` reads humans only).
 */

import type { PrismEvaluationModel } from '@/modules/projects/model';
import { PRISM_CRITERIA } from './prism-criteria';
import { calculateCriterionScore, calculatePs, calculateTotalPrismScore } from './prism-calculator';
import { DEBATE_ZONE_THRESHOLD, type PsModelConfig } from './ps-model';

/**
 * A model agrees when its total is less than this many points from the median model
 * total. PrismOS convention: Cooper says to average the models that "broadly agree"
 * and gives no number.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB.
 */
export const JURY_AGREEMENT_BAND = 5;

/**
 * A team total this many points or more from the consensus is flagged for discussion.
 * PrismOS convention: Cooper says to "probe the gaps" where management's scores diverge
 * sharply from the AI consensus, and gives no number.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens
 *      New-Product Investment Decisions." Product Development Institute.
 */
export const JURY_GAP_FLAG = 10;

/**
 * The five models in Cooper's CORE study, offered as suggestions when a run names its
 * model; any name is accepted.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens
 *      New-Product Investment Decisions." Product Development Institute.
 */
export const CORE_STUDY_MODELS = ['Claude', 'Gemini', 'Perplexity Pro', 'DeepSeek', 'ChatGPT'] as const;

/** One model's vote: its latest run scored 7 of 7. */
export interface JuryVote {
  raterId: string;
  model: string;
  total: number;
  ps: number;
  inBand: boolean;
  criterionScores: Record<string, number>;
}

/** One criterion the team scored, against the agreeing models' mean. */
export interface JuryCriterionGap {
  criterionId: string;
  team: number;
  consensus: number;
  gap: number;
  flagged: boolean;
}

export interface AiJury {
  /** One per model, in the order the models first ran. */
  votes: JuryVote[];
  /** Earlier complete runs of a model that has a later one. */
  superseded: string[];
  /** AI runs not scored on every sub-factor: no vote. */
  incomplete: string[];
  /** AI runs saved without a model (before P-03): no vote. */
  noModel: string[];
  /** Null with fewer than 2 models: one model is no jury. */
  median: number | null;
  /** Mean total of the agreeing models; null unless 2 or more agree. */
  consensus: number | null;
  consensusPs: number | null;
  /** Sample SD of the voting models' totals, Cooper's across-model SD; null under 2 models. */
  spread: number | null;
  /** Team total minus consensus; null while either is missing. */
  gap: number | null;
  gapFlagged: boolean;
  /** Empty without a consensus. */
  criterionGaps: JuryCriterionGap[];
}

const mean = (values: number[]): number => values.reduce((sum, v) => sum + v, 0) / values.length;

/**
 * The jury for an evaluation: one vote per model (its latest run scored on every
 * sub-factor), agreement within `JURY_AGREEMENT_BAND` of the median model, consensus
 * as the mean of 2 or more agreeing models, and the team's gap from it. When the
 * models disagree there is no consensus: no average is forced.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens
 *      New-Product Investment Decisions." Product Development Institute (Table 2: five
 *      models, across-model SD).
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB: "average the ones that broadly agree".
 * @see Cooper, R.G. (2026). "A 'Jury of AI Judges': A Better Way to Make High-Risk
 *      Decisions in Business." PDMA kHUB: "If they disagree substantially, don't force an average."
 */
export function calculateAiJury(
  evaluation: Pick<PrismEvaluationModel, 'raters' | 'raterScores' | 'calculations'>,
  psModel: PsModelConfig,
): AiJury {
  const scoresById = new Map(evaluation.raterScores.map((rs) => [rs.raterId, rs]));
  const latest = new Map<string, JuryVote>();
  const superseded: string[] = [];
  const incomplete: string[] = [];
  const noModel: string[] = [];

  for (const rater of evaluation.raters) {
    if (rater.type !== 'ai-generated') continue;
    if (rater.model === undefined) {
      noModel.push(rater.id);
      continue;
    }
    const rs = scoresById.get(rater.id);
    const scored = new Set(
      rs?.criterionScores.flatMap((cs) => cs.subFactorScores.map((sf) => `${cs.criterionId}/${sf.subFactorId}`)),
    );
    if (!rs || !PRISM_CRITERIA.every((c) => c.subFactors.every((sf) => scored.has(`${c.id}/${sf.id}`)))) {
      incomplete.push(rater.id);
      continue;
    }
    const total = calculateTotalPrismScore([rater], [rs]);
    const key = rater.model.toLowerCase();
    const earlier = latest.get(key);
    if (earlier) superseded.push(earlier.raterId);
    latest.set(key, {
      raterId: rater.id,
      model: rater.model,
      total,
      ps: calculatePs(total, psModel),
      inBand: false,
      criterionScores: Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, calculateCriterionScore([rater], [rs], c.id)])),
    });
  }

  const votes = [...latest.values()];
  const empty = { votes, superseded, incomplete, noModel, consensus: null, consensusPs: null, gap: null, gapFlagged: false, criterionGaps: [] };
  if (votes.length < 2) return { ...empty, median: null, spread: null };

  const sorted = votes.map((v) => v.total).sort((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = sorted.length % 2 === 1 ? sorted[Math.floor(middle)]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  const average = mean(sorted);
  const spread = Math.sqrt(sorted.reduce((sum, t) => sum + (t - average) ** 2, 0) / (sorted.length - 1));
  for (const vote of votes) vote.inBand = Math.abs(vote.total - median) < JURY_AGREEMENT_BAND;

  const agreeing = votes.filter((v) => v.inBand);
  if (agreeing.length < 2) return { ...empty, median, spread };

  const consensus = mean(agreeing.map((v) => v.total));
  const team = evaluation.calculations.totalScore;
  const gap = team === null ? null : team - consensus;
  const criterionGaps =
    team === null
      ? []
      : PRISM_CRITERIA.flatMap((c) => {
          const teamScore = evaluation.calculations.mainScores[c.id];
          if (teamScore === undefined) return [];
          const juryScore = mean(agreeing.map((v) => v.criterionScores[c.id]!));
          const criterionGap = teamScore - juryScore;
          return [{ criterionId: c.id, team: teamScore, consensus: juryScore, gap: criterionGap, flagged: Math.abs(criterionGap) >= DEBATE_ZONE_THRESHOLD }];
        });

  return {
    ...empty,
    median,
    spread,
    consensus,
    consensusPs: calculatePs(consensus, psModel),
    gap,
    gapFlagged: gap !== null && Math.abs(gap) >= JURY_GAP_FLAG,
    criterionGaps,
  };
}
