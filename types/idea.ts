import { z } from 'zod';
import { PrismEvaluationSchema } from './prism';

export const IdeaSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  submittedBy: z.string(),
  nominatedBy: z
    .object({
      name: z.string(),
      organization: z.string().optional(),
      role: z.string().optional(),
    })
    .optional(),
  source: z.enum(['internal', 'partner', 'advisory-council', 'community', 'accelerator']),
  timestamp: z.string(),
  status: z.enum(['submitted', 'under-review', 'promoted', 'declined']),
  evaluation: PrismEvaluationSchema.optional(),
  ratings: z.array(z.number().min(0).max(10)).optional(),
  averageRating: z.number().min(0).max(10).optional(),
  declineReason: z.string().optional(),
});

export type Idea = z.infer<typeof IdeaSchema>;
