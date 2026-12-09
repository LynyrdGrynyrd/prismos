import { z } from '@/shared/lib/zod';

/** An objective and its key results (OKR). */
export const OkrSchema = z.object({
  id: z.string(),
  objective: z.string(),
  keyResults: z.array(z.string()),
});

export type Okr = z.output<typeof OkrSchema>;
