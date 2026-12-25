import * as z from '@/shared/lib/zod';
import type { PrismProject } from '@/modules/projects/model';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';
import type { Patch } from '@/shared/lib/patch';
import { checklistEntries, type ChecklistDraft } from './checklist';
import { POST_LAUNCH_ECO_CHECK_ITEMS } from './eco-design';
import { PostLaunchReviewTypeSchema, type PostLaunchReview } from './post-launch-review';

/** The post-launch review form: every field is the text it shows, and what is required says so. */
export const PostLaunchDraftSchema = z.object({
  projectedRevenue12m: z.string(),
  actualRevenue12m: z.string(),
  projectedTotalCost: z.string(),
  actualTotalCost: z.string(),
  targetLaunchDate: z.string().refine(hasLikelyYear, YEAR_ERROR),
  actualLaunchDate: z.string().refine(hasLikelyYear, YEAR_ERROR),
  reviewType: z.enum(PostLaunchReviewTypeSchema.options, { error: 'Choose a review type' }),
  metFinancialObjectives: z.enum(['true', 'false'], { error: 'Choose yes or no' }),
  teamDeliveredAsPromised: z.enum(['true', 'false', '']),
  gateApprovedEcv: z.string(),
  lessonsLearned: z.string(),
  retrospectiveNotes: z.string(),
  lessonTagsRaw: z.string(),
  reviewedBy: z.string().trim().min(1, 'Reviewer name is required'),
  reviewedAt: z.string().min(1, 'Review date is required').refine(hasLikelyYear, YEAR_ERROR),
});
export type PostLaunchDraft = z.output<typeof PostLaunchDraftSchema>;

/** A draft before the review type and the verdict are chosen. */
export type NewPostLaunchDraft = Omit<PostLaunchDraft, 'reviewType' | 'metFinancialObjectives'>;

/** The ECV a Go approved, and at which gate (`approvedBaseline`). */
type Baseline = { ecv: number; gate: number } | null;

/** A new review starts from the project's plan, signed by the last reviewer and dated today. */
export function newPostLaunchDraft(
  project: Pick<PrismProject, 'targetLaunchDate' | 'financials'> | undefined,
  baseline: Baseline,
  reviewedBy: string,
  today: string,
): NewPostLaunchDraft {
  const devCost = project?.financials.devCost ?? 0;
  return {
    projectedRevenue12m: '',
    actualRevenue12m: '',
    projectedTotalCost: devCost > 0 ? String(devCost) : '',
    actualTotalCost: '',
    targetLaunchDate: project?.targetLaunchDate ?? '',
    actualLaunchDate: '',
    teamDeliveredAsPromised: '',
    gateApprovedEcv: baseline === null ? '' : String(baseline.ecv),
    lessonsLearned: '',
    retrospectiveNotes: '',
    lessonTagsRaw: '',
    reviewedBy,
    reviewedAt: today,
  };
}

const text = (value: number | undefined) => (value === undefined ? '' : String(value));

/** A recorded review as the form shows it, to correct. */
export function postLaunchDraftOf(review: PostLaunchReview): PostLaunchDraft {
  return {
    projectedRevenue12m: text(review.projectedRevenue12m),
    actualRevenue12m: text(review.actualRevenue12m),
    projectedTotalCost: text(review.projectedTotalCost),
    actualTotalCost: text(review.actualTotalCost),
    targetLaunchDate: review.targetLaunchDate ?? '',
    actualLaunchDate: review.actualLaunchDate ?? '',
    reviewType: review.reviewType,
    metFinancialObjectives: review.metFinancialObjectives ? 'true' : 'false',
    teamDeliveredAsPromised: review.teamDeliveredAsPromised === undefined ? '' : review.teamDeliveredAsPromised ? 'true' : 'false',
    gateApprovedEcv: text(review.gateApprovedEcv),
    lessonsLearned: review.lessonsLearned ?? '',
    retrospectiveNotes: review.retrospectiveNotes ?? '',
    lessonTagsRaw: (review.lessonTags ?? []).join(', '),
    reviewedBy: review.reviewedBy,
    // Stored reviews may carry a time; the date field takes a day.
    reviewedAt: review.reviewedAt.slice(0, 10),
  };
}

/** The eco-design answers of a recorded review as the checklist holds them. */
export function ecoDraftOf(review: PostLaunchReview | undefined): ChecklistDraft {
  return Object.fromEntries((review?.ecoCheck ?? []).map(({ item, answer, note }) => [item, { answer, note: note ?? '' }]));
}

/** An amount as typed: nothing for an empty or unreadable field. */
function amount(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/** The results a draft shows so far, for the live comparison with the plan. */
export function draftResults(draft: Partial<PostLaunchDraft>) {
  return {
    projectedRevenue12m: amount(draft.projectedRevenue12m),
    actualRevenue12m: amount(draft.actualRevenue12m),
    projectedTotalCost: amount(draft.projectedTotalCost),
    actualTotalCost: amount(draft.actualTotalCost),
    targetLaunchDate: draft.targetLaunchDate || undefined,
    actualLaunchDate: draft.actualLaunchDate || undefined,
  };
}

type Entered = Omit<PostLaunchReview, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>;

/** What the form enters: an emptied optional field is `undefined`, so an edit clears it (`applyPatch`). */
export function enteredReview(draft: PostLaunchDraft, eco: ChecklistDraft, baseline: Baseline): Patch<Entered> & Pick<Entered, 'reviewType' | 'metFinancialObjectives' | 'reviewedBy' | 'reviewedAt'> {
  const gateApprovedEcv = amount(draft.gateApprovedEcv);
  const ecoCheck = checklistEntries(POST_LAUNCH_ECO_CHECK_ITEMS, eco);
  const lessonTags = draft.lessonTagsRaw.split(',').map((tag) => tag.trim()).filter(Boolean);
  return {
    reviewType: draft.reviewType,
    metFinancialObjectives: draft.metFinancialObjectives === 'true',
    reviewedBy: draft.reviewedBy,
    reviewedAt: draft.reviewedAt,
    ...draftResults(draft),
    teamDeliveredAsPromised: draft.teamDeliveredAsPromised ? draft.teamDeliveredAsPromised === 'true' : undefined,
    gateApprovedEcv,
    gateApprovedAt: baseline !== null && gateApprovedEcv === baseline.ecv ? baseline.gate : undefined,
    lessonsLearned: draft.lessonsLearned.trim() || undefined,
    retrospectiveNotes: draft.retrospectiveNotes.trim() || undefined,
    lessonTags: lessonTags.length > 0 ? lessonTags : undefined,
    ecoCheck: ecoCheck.length > 0 ? ecoCheck : undefined,
  };
}
