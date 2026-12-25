import * as z from '@/shared/lib/zod';

export const FuzzyPayoffInputsSchema = z.object({
  npvPessimistic: z.number(),
  npvMostLikely: z.number(),
  npvOptimistic: z.number(),
}).refine(d => d.npvPessimistic <= d.npvMostLikely, {
  message: 'Pessimistic NPV must be <= most-likely NPV',
  path: ['npvPessimistic'],
}).refine(d => d.npvMostLikely <= d.npvOptimistic, {
  message: 'Most-likely NPV must be <= optimistic NPV',
  path: ['npvOptimistic'],
});
export type FuzzyPayoffInputs = z.infer<typeof FuzzyPayoffInputsSchema>;

export const FuzzyPayoffResultSchema = z.object({
  alpha: z.number(),
  beta: z.number(),
  positiveAreaFraction: z.number().min(0).max(1),
  possibilisticMeanPositive: z.number(),
  possibilisticMean: z.number(),
  rov: z.number(),
  case: z.enum(['all-positive', 'straddle-a-positive', 'straddle-a-negative', 'all-negative']),
});
export type FuzzyPayoffResult = z.infer<typeof FuzzyPayoffResultSchema>;

export const StoredFuzzyPayoffSchema = z.object({
  npvPessimistic: z.number(),
  npvMostLikely: z.number(),
  npvOptimistic: z.number(),
  computedAt: z.string(),
  /** Cached ROV from calculateFuzzyPayoff(). */
  rov: z.number().exactOptional(),
  /** Cached positive area fraction (UI label: "Success Factor"). Matches FuzzyPayoffResult.positiveAreaFraction. */
  positiveAreaFraction: z.number().min(0).max(1).exactOptional(),
  /** Cached possibilistic mean (center of gravity of the fuzzy distribution). */
  possibilisticMean: z.number().exactOptional(),
});
export type StoredFuzzyPayoff = z.infer<typeof StoredFuzzyPayoffSchema>;
