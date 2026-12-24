import * as z from '@/shared/lib/zod';
import { isProductProject, type PrismProject } from '@/modules/projects/model';
import { EcoCheckSchema } from './eco-design';
import { isGoDecision, type GateReviewRecord } from './gate-review';

/**
 * Many firms hold an early post-launch review and a final one, twelve to eighteen months after
 * launch; the final review marks the end of the project.
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. Post-launch review.
 */
export const PostLaunchReviewTypeSchema = z.enum(['initial', 'final']);

export const PostLaunchReviewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** A Final review completes the project. */
  reviewType: PostLaunchReviewTypeSchema,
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
  /** The eco-design answers for the launch and after (G-13). */
  ecoCheck: EcoCheckSchema.exactOptional(),
  /** Reviewer name. */
  reviewedBy: z.string(),
  reviewedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PostLaunchReview = z.infer<typeof PostLaunchReviewSchema>;

/** A review as the data boundary reads it: one saved before G-06 has no `reviewType`. */
export const StoredPostLaunchReviewSchema = PostLaunchReviewSchema.extend({
  reviewType: PostLaunchReviewTypeSchema.exactOptional(),
});
export type StoredPostLaunchReview = z.output<typeof StoredPostLaunchReviewSchema>;

/**
 * A review saved before G-06 counts as Final when its project is completed, else Initial. The
 * localStorage load and the JSON import apply it; DB mode's migration does the same
 * (`drizzle/0003_post_launch_review_type.sql`).
 */
export function withReviewType(
  { reviewType, ...review }: StoredPostLaunchReview,
  completedProjectIds: ReadonlySet<string>,
): PostLaunchReview {
  return { ...review, reviewType: reviewType ?? (completedProjectIds.has(review.projectId) ? 'final' : 'initial') };
}

/**
 * The ECV a post-launch review compares results against: the one the Gate 3 Go approved (the
 * Investment Case), else the latest Go's, read from the decision's snapshot. Null without a Go
 * that carries an ECV.
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed.: results are "compared to
 * projections made at Gates 3 and 5".
 */
export function approvedBaseline(reviews: readonly GateReviewRecord[]): { ecv: number; gate: number } | null {
  const approvals = reviews
    .flatMap((review) =>
      isGoDecision(review.decision) && review.snapshot?.ecv != null
        ? [{ ecv: review.snapshot.ecv, gate: review.gateNumber, date: review.reviewDate }]
        : [],
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const chosen = approvals.findLast((approval) => approval.gate === 3) ?? approvals.at(-1);
  return chosen ? { ecv: chosen.ecv, gate: chosen.gate } : null;
}

/**
 * Each project's commercial outcome: whether it met its financial objectives at its latest Final
 * post-launch review. An Initial review resolves nothing, and neither does a project marked
 * complete without one (handoff block 5).
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. Post-launch review.
 */
export function finalReviewVerdicts(reviews: readonly PostLaunchReview[]): ReadonlyMap<string, boolean> {
  const latest = new Map<string, PostLaunchReview>();
  for (const review of reviews) {
    if (review.reviewType !== 'final') continue;
    const held = latest.get(review.projectId);
    if (!held || byReviewed(held, review) < 0) latest.set(review.projectId, review);
  }
  return new Map([...latest].map(([projectId, review]) => [projectId, review.metFinancialObjectives]));
}

/** Oldest first, by the day of the review and then by when it was entered. */
export function byReviewed(a: PostLaunchReview, b: PostLaunchReview): number {
  return a.reviewedAt.localeCompare(b.reviewedAt) || a.createdAt.localeCompare(b.createdAt);
}

/** The review whose verdict a project carries: its latest Final one, else its latest. */
export function standingReview(reviews: readonly PostLaunchReview[], projectId: string): PostLaunchReview | null {
  const own = reviews.filter((review) => review.projectId === projectId).toSorted(byReviewed);
  return own.findLast((review) => review.reviewType === 'final') ?? own.at(-1) ?? null;
}

/**
 * This portfolio's launched product projects that have a Final post-launch review verdict
 * (`resolved`), and how many of them met their financial objectives (`succeeded`): the
 * portfolio's own row beside the published launched-product success rates (report 32).
 * AI-adoption projects are left out, as from every product count.
 */
export function launchedOutcomeCounts(
  projects: readonly Pick<PrismProject, 'id' | 'trackType'>[],
  verdicts: ReadonlyMap<string, boolean>,
): { succeeded: number; resolved: number } {
  let succeeded = 0;
  let resolved = 0;
  for (const project of projects) {
    const met = verdicts.get(project.id);
    if (met === undefined || !isProductProject(project)) continue;
    resolved += 1;
    if (met) succeeded += 1;
  }
  return { succeeded, resolved };
}

/** Whether deleting the review makes the project active again: it completed with its last Final one. */
export function reopensProject(
  review: PostLaunchReview,
  reviews: readonly PostLaunchReview[],
  project: Pick<PrismProject, 'status'>,
): boolean {
  const otherFinal = reviews.some((r) => r.projectId === review.projectId && r.reviewType === 'final' && r.id !== review.id);
  return project.status === 'completed' && review.reviewType === 'final' && !otherFinal;
}

/** Whether a review holds anything a later project can learn from. */
export function hasLessons({ lessonsLearned, retrospectiveNotes, lessonTags }: PostLaunchReview): boolean {
  return Boolean(lessonsLearned || retrospectiveNotes || lessonTags?.length);
}
