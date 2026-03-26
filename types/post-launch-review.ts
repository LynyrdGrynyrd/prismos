import { z } from 'zod';

export const PostLaunchReviewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** Actual revenue in first 12 months post-launch. */
  actualRevenue12m: z.number().optional(),
  /** Projected revenue from the Investment Case. */
  projectedRevenue12m: z.number().optional(),
  /** Actual total development cost. */
  actualTotalCost: z.number().optional(),
  /** Projected total cost from the Investment Case. */
  projectedTotalCost: z.number().optional(),
  /** Actual launch date vs. target. */
  actualLaunchDate: z.string().optional(),
  targetLaunchDate: z.string().optional(),
  /** Did the project meet its financial objectives? */
  metFinancialObjectives: z.boolean(),
  /** Qualitative assessment. */
  lessonsLearned: z.string().optional(),
  /** What would you do differently? */
  retrospectiveNotes: z.string().optional(),
  /** Team accountability: did the team deliver what they promised? */
  teamDeliveredAsPromised: z.boolean().optional(),
  /** ECV at the gate where the Investment Case was approved (typically Gate 3).
   * Captures the approved baseline for variance comparison — not a floating projection. */
  gateApprovedEcv: z.number().optional(),
  /** Gate number at which the Investment Case was approved. */
  gateApprovedAt: z.number().int().min(1).max(5).optional(),
  /** Tags for categorizing lessons (e.g., 'market-sizing', 'cost-estimation', 'timeline'). */
  lessonTags: z.array(z.string()).optional(),
  /** Reviewer name. */
  reviewedBy: z.string(),
  reviewedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PostLaunchReview = z.infer<typeof PostLaunchReviewSchema>;
