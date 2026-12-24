import * as z from '@/shared/lib/zod';

export const DistributionConfigSchema = z.object({
  type: z.enum(['triangular', 'uniform']),
  min: z.number().min(0).max(1),
  mode: z.number().min(0).max(1).exactOptional(), // only for triangular
  max: z.number().min(0).max(1),
}).refine(d => d.min <= d.max, { message: 'min must be <= max' })
  .refine(d => d.type !== 'triangular' || (d.mode !== undefined && d.mode >= d.min && d.mode <= d.max), {
    message: 'triangular mode must be between min and max',
  });
export type DistributionConfig = z.infer<typeof DistributionConfigSchema>;

export const MonteCarloConfigSchema = z.object({
  /** Number of simulation runs. Default 10,000. Max 100,000. */
  iterations: z.number().int().min(100).max(100_000).default(10_000),
  /** Distribution for Pc (commercial success probability). */
  pcDistribution: DistributionConfigSchema,
  /** Distribution for Pd (development success probability). */
  pdDistribution: DistributionConfigSchema,
  /** Distribution for Pv (validation success probability). */
  pvDistribution: DistributionConfigSchema,
  /** Distribution for Pf (feasibility probability). Only used at Gate 2. */
  pfDistribution: DistributionConfigSchema.exactOptional(),
  /** Optional: distribution for sale value S (allow NPV uncertainty too). */
  saleValueDistribution: z.object({
    type: z.enum(['triangular', 'uniform']),
    min: z.number(),
    mode: z.number().exactOptional(),
    max: z.number(),
  }).exactOptional(),
});
export type MonteCarloConfig = z.infer<typeof MonteCarloConfigSchema>;

export const HistogramBinSchema = z.object({
  binStart: z.number(),
  binEnd: z.number(),
  count: z.number(),
});
export type HistogramBin = z.infer<typeof HistogramBinSchema>;

export const MonteCarloResultSchema = z.object({
  /** Array of simulated ECV values. */
  ecvSamples: z.array(z.number()),
  /** Histogram bin edges and counts for visualization. */
  histogram: z.array(HistogramBinSchema),
  /** Key percentiles. */
  p10: z.number(),
  p25: z.number(),
  p50: z.number(),
  p75: z.number(),
  p90: z.number(),
  mean: z.number(),
  stdDev: z.number(),
  /** Fraction of simulations where ECV > 0. */
  probabilityPositive: z.number().min(0).max(1),
  iterations: z.number(),
  computedAt: z.string(),
});
export type MonteCarloResult = z.infer<typeof MonteCarloResultSchema>;

/** Stored on the project — config + summary results (not raw samples). */
export const StoredMonteCarloSchema = z.object({
  config: MonteCarloConfigSchema,
  /**
   * The gate whose ECV formula the run used. A summary from another gate is stale;
   * one saved before this field existed counts as run at the project's gate.
   */
  gateNumber: z.number().int().min(1).max(5).exactOptional(),
  /** The project's ECV when it ran. An edit that changes the ECV makes the summary stale (`currentMonteCarlo`). */
  ecv: z.number().exactOptional(),
  p10: z.number(),
  p50: z.number(),
  p90: z.number(),
  mean: z.number(),
  probabilityPositive: z.number().min(0).max(1),
  computedAt: z.string(),
});
export type StoredMonteCarlo = z.infer<typeof StoredMonteCarloSchema>;
