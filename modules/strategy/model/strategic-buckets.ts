import { z } from '@/shared/lib/zod';

/**
 * Strategic bucket for portfolio allocation (e.g., Incremental / Adjacent / Transformational).
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const StrategicBucketSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Target allocation as a percentage of total portfolio investment (e.g., 70 = 70%) */
  targetAllocationPercent: z.number().min(0).max(100),
  /** Tailwind / hex color used in charts. Must meet WCAG AA on white background. */
  color: z.string(),
});

export type StrategicBucket = z.output<typeof StrategicBucketSchema>;
