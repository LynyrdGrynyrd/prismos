import { z } from '@/shared/lib/zod';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';

/**
 * Everything replaceAll() writes: every shared entity. An entity added under the X-03 recipe joins it.
 * Server-safe, so the replace-all route can parse request bodies with it.
 */
export const ReplaceAllSnapshotSchema = z.object({
  projects: z.array(PrismProjectSchema),
  ideas: z.array(IdeaModelSchema),
  portfolio: PortfolioSchema,
  gateReviews: z.array(GateReviewRecordSchema),
  postLaunchReviews: z.array(PostLaunchReviewSchema),
  scenarios: z.array(ScenarioSchema),
});

export type ReplaceAllSnapshot = z.output<typeof ReplaceAllSnapshotSchema>;
