import * as z from '@/shared/lib/zod';

/**
 * Strategic bucket for portfolio allocation (e.g., Incremental / Adjacent / Transformational).
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const StrategicBucketSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Target allocation as a percentage of total portfolio investment (e.g., 70 = 70%) */
  targetAllocationPercent: z.number().min(0).max(100),
});

export type StrategicBucket = z.output<typeof StrategicBucketSchema>;
