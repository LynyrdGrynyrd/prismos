import { z } from '@/shared/lib/zod';

export const PostLaunchReviewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** Actual revenue in first 12 months post-launch. */
  actualRevenue12m: z.number().exactOptional(),
  /** Projected revenue from the Investment Case. */
  projectedRevenue12m: z.number().exactOptional(),
  /** Actual total development cost. */
  actualTotalCost: z.number().exactOptional(),
  /** Projected total cost from the Investment Case. */
  projectedTotalCost: z.number().exactOptional(),
  /** Actual launch date vs. target. */
  actualLaunchDate: z.string().exactOptional(),
  targetLaunchDate: z.string().exactOptional(),
  /** Did the project meet its financial objectives? */
  metFinancialObjectives: z.boolean(),
  /** Qualitative assessment. */
  lessonsLearned: z.string().exactOptional(),
  /** What would you do differently? */
  retrospectiveNotes: z.string().exactOptional(),
  /** Team accountability: did the team deliver what they promised? */
  teamDeliveredAsPromised: z.boolean().exactOptional(),
  /** ECV at the gate where the Investment Case was approved (typically Gate 3).
   * Captures the approved baseline for variance comparison — not a floating projection. */
  gateApprovedEcv: z.number().exactOptional(),
  /** Gate number at which the Investment Case was approved. */
  gateApprovedAt: z.number().int().min(1).max(5).exactOptional(),
  /** Tags for categorizing lessons (e.g., 'market-sizing', 'cost-estimation', 'timeline'). */
  lessonTags: z.array(z.string()).exactOptional(),
  /** Reviewer name. */
  reviewedBy: z.string(),
  reviewedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PostLaunchReview = z.infer<typeof PostLaunchReviewSchema>;
