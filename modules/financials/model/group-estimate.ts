/**
 * Cooper's modified Delphi, for the four probabilities an ECV takes: several people each write an
 * estimate before they hear each other, and their average is the probability.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, sec. 5.1.
 */

import * as z from '@/shared/lib/zod';

/** Pt and Ps are left out: the ECV works them out from these four. */
export const EstimatedProbabilitySchema = z.enum(['pf', 'pd', 'pv', 'pc']);
export type EstimatedProbability = z.output<typeof EstimatedProbabilitySchema>;

export const GroupEstimateSchema = z.object({
  id: z.string(),
  probability: EstimatedProbabilitySchema,
  /** Who took part. */
  people: z.array(z.string()),
  /** Each round's estimates (0-1), low to high, so that no number has a name. The last round counts. */
  rounds: z.array(z.array(z.number().min(0).max(1)).min(1)).min(1),
  /** The value it replaced. */
  before: z.number().min(0).max(1),
  /** When it was put in the project (ISO 8601). */
  usedAt: z.string(),
  /** Who put it there, as the browser had it: a note, not proof. */
  usedBy: z.string().exactOptional(),
});
export type GroupEstimate = z.output<typeof GroupEstimateSchema>;

/** Cooper: "No more than three votes are needed." */
export const MAX_ROUNDS = 3;

/** One estimate is one person's opinion, not a group's. */
export const MIN_PEOPLE = 2;

/**
 * Where each probability is stored, and the question that asks for it. Each question names what is taken
 * as given: asked for "the chance of success", people give the overall chance, and in the Pc field that
 * counts the technical risk twice.
 */
export const GROUP_PROBABILITIES = {
  pf: {
    symbol: 'Pf',
    field: 'probabilityFeasibilitySuccess',
    question: 'What is the chance that the feasibility work succeeds?',
  },
  pd: {
    symbol: 'Pd',
    field: 'probabilityDevelopmentSuccess',
    question: 'If it proves feasible, what is the chance that development succeeds?',
  },
  pv: {
    symbol: 'Pv',
    field: 'probabilityValidationSuccess',
    question: 'If development succeeds, what is the chance that it passes testing and validation?',
  },
  pc: {
    symbol: 'Pc',
    field: 'probabilityCommercialSuccess',
    question: 'If it works technically, what is the chance that it meets its financial objectives in the market?',
  },
} as const satisfies Record<EstimatedProbability, { symbol: string; field: string; question: string }>;

type Probabilities = Record<(typeof GROUP_PROBABILITIES)[EstimatedProbability]['field'], number>;

/** A round's estimates as they are kept: low to high. */
export const lowToHigh = (estimates: readonly number[]): number[] => estimates.toSorted((a, b) => a - b);

/**
 * The plain average of the last round, to a tenth of a percent; null before anyone has answered. An
 * earlier round is not mixed in: the last vote replaces it.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, sec. 5.1.
 */
export function groupAverage(rounds: readonly (readonly number[])[]): number | null {
  const last = rounds.at(-1);
  if (!last?.length) return null;
  // Summed in whole percents, as typed: fractions would put a half just under itself.
  const percents = last.reduce((sum, estimate) => sum + Math.round(estimate * 100), 0);
  return Math.round((percents * 10) / last.length) / 1000;
}

/**
 * The group estimate a probability agrees with: the latest one made for it, while the project holds its
 * average. A different value typed since is not the group's, and nothing then says it is.
 */
export function estimateSource(
  financials: Probabilities & { groupEstimates?: readonly GroupEstimate[] },
  probability: EstimatedProbability,
): GroupEstimate | undefined {
  const latest = (financials.groupEstimates ?? [])
    .filter((estimate) => estimate.probability === probability)
    .toSorted((a, b) => a.usedAt.localeCompare(b.usedAt))
    .at(-1);
  return latest && groupAverage(latest.rounds) === financials[GROUP_PROBABILITIES[probability].field] ? latest : undefined;
}
