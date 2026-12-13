import type { postLaunchReviews } from '@/db/schema';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import { type EntityCodec, nowIso } from './codec';

export const postLaunchReviewCodec: EntityCodec<PostLaunchReview, typeof postLaunchReviews> = {
  entity: 'postLaunchReviews',
  schema: PostLaunchReviewSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    projectId: { column: 'projectId', encoding: 'value' },
    reviewType: { column: 'reviewType', encoding: 'value' },
    actualRevenue12m: { column: 'actualRevenue12m', encoding: 'value' },
    projectedRevenue12m: { column: 'projectedRevenue12m', encoding: 'value' },
    actualTotalCost: { column: 'actualCost', encoding: 'value' },
    projectedTotalCost: { column: 'projectedCost', encoding: 'value' },
    actualLaunchDate: { column: 'actualTimeline', encoding: 'value' },
    targetLaunchDate: { column: 'projectedTimeline', encoding: 'value' },
    metFinancialObjectives: { column: 'metFinancialObjectives', encoding: 'value', ifNull: () => false },
    lessonsLearned: { column: 'lessonsLearned', encoding: 'value' },
    lessonTags: { column: 'lessonTags', encoding: 'json' },
    ecoCheck: { column: 'ecoCheck', encoding: 'json' },
    reviewedBy: { column: 'reviewerName', encoding: 'value', ifNull: () => '' },
    reviewedAt: { column: 'reviewDate', encoding: 'value', ifNull: nowIso },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
    retrospectiveNotes: { column: 'retrospectiveNotes', encoding: 'value' },
    teamDeliveredAsPromised: { column: 'teamDeliveredAsPromised', encoding: 'value' },
    gateApprovedEcv: { column: 'gateApprovedEcv', encoding: 'value' },
    gateApprovedAt: { column: 'gateApprovedAt', encoding: 'value' },
  },
  noColumn: {},
};
