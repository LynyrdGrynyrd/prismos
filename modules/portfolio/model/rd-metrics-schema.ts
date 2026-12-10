import { z } from '@/shared/lib/zod';
export const RdMetricsSchema = z.object({
  killRate: z.number().min(0).max(1),
  hitRate: z.number().min(0).max(1).nullable(),
  onTimeGateRate: z.number().min(0).max(1).nullable(),
  cycleTime: z.number().nullable(),
  rdIntensity: z.number().nullable(),
  activeCount: z.number().int(),
  killedCount: z.number().int(),
  launchedCount: z.number().int(),
});
export type RdMetrics = z.infer<typeof RdMetricsSchema>;
