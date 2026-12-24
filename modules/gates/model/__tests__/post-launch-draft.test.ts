import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { applyPatch } from '@/shared/lib/patch';
import { PostLaunchDraftSchema, ecoDraftOf, enteredReview, newPostLaunchDraft, postLaunchDraftOf } from '../post-launch-draft';
import type { PostLaunchReview } from '../post-launch-review';

const recorded: PostLaunchReview = {
  id: 'plr-1',
  projectId: 'proj-1',
  reviewType: 'final',
  metFinancialObjectives: true,
  projectedRevenue12m: 1_000_000,
  actualRevenue12m: 1_200_000,
  actualLaunchDate: '2026-02-03',
  teamDeliveredAsPromised: false,
  gateApprovedEcv: 1_500_000,
  gateApprovedAt: 3,
  lessonsLearned: 'Start sampling earlier.',
  lessonTags: ['timeline', 'market-sizing'],
  ecoCheck: [{ item: 'end-of-life', answer: 'no', note: 'No take-back yet' }],
  reviewedBy: 'Reviewer',
  reviewedAt: '2027-02-01T00:00:00.000Z',
  createdAt: '2027-02-01T09:00:00.000Z',
  updatedAt: '2027-02-01T09:00:00.000Z',
};

describe('a new review', () => {
  it("starts from the project's plan, the approved ECV, the last reviewer and today", () => {
    const project = makeProject({ targetLaunchDate: '2026-01-15' });
    expect(newPostLaunchDraft(project, { ecv: 1_500_000, gate: 3 }, 'Reviewer', '2027-02-01')).toMatchObject({
      projectedTotalCost: '600000',
      targetLaunchDate: '2026-01-15',
      gateApprovedEcv: '1500000',
      reviewedBy: 'Reviewer',
      reviewedAt: '2027-02-01',
      actualRevenue12m: '',
    });
    expect(newPostLaunchDraft(undefined, null, '', '2027-02-01')).toMatchObject({ projectedTotalCost: '', gateApprovedEcv: '' });
  });

  it('asks for the type, the verdict, the reviewer and the date', () => {
    const { error } = PostLaunchDraftSchema.safeParse({ ...newPostLaunchDraft(undefined, null, ' ', ''), reviewType: undefined });
    expect(error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ['reviewType', 'Choose a review type'],
      ['metFinancialObjectives', 'Choose yes or no'],
      ['reviewedBy', 'Reviewer name is required'],
      ['reviewedAt', 'Review date is required'],
    ]);
  });
});

describe('an edited review', () => {
  const baseline = { ecv: 1_500_000, gate: 3 };

  it('comes back as it was when nothing is changed', () => {
    const { id, projectId, createdAt, updatedAt, ...fields } = recorded;
    const entered = applyPatch({ id, projectId, createdAt, updatedAt } as PostLaunchReview, enteredReview(postLaunchDraftOf(recorded), ecoDraftOf(recorded), baseline));
    expect(entered).toEqual({ id, projectId, createdAt, updatedAt, ...fields, reviewedAt: '2027-02-01' });
  });

  it('drops an answer that was emptied', () => {
    const draft = { ...postLaunchDraftOf(recorded), lessonsLearned: ' ', actualRevenue12m: '', lessonTagsRaw: '', teamDeliveredAsPromised: '' as const };
    const edited = applyPatch({ ...recorded }, enteredReview(draft, {}, baseline));
    for (const key of ['lessonsLearned', 'actualRevenue12m', 'lessonTags', 'teamDeliveredAsPromised', 'ecoCheck']) {
      expect(edited).not.toHaveProperty(key);
    }
  });

  it('names the gate of the approved ECV only while the figure is that one', () => {
    const draft = postLaunchDraftOf(recorded);
    expect(enteredReview(draft, {}, baseline).gateApprovedAt).toBe(3);
    expect(enteredReview({ ...draft, gateApprovedEcv: '1400000' }, {}, baseline).gateApprovedAt).toBeUndefined();
  });
});
