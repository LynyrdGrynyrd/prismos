import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { getStorageFailures, localStorageDAL, resetStorageFailuresForTests } from '../dal-client';

const PROJECTS_KEY = 'prismos-prism-projects';
const POST_LAUNCH_REVIEWS_KEY = 'prismos-post-launch-reviews';

/** A review as stored by an older version: no reviewType. */
const legacyReview = (id: string, projectId: string) => ({
  id,
  projectId,
  metFinancialObjectives: true,
  reviewedBy: 'R',
  reviewedAt: '2025-06-01',
  createdAt: '2025-06-01T00:00:00Z',
  updatedAt: '2025-06-01T00:00:00Z',
});

const storedReviews = (): Record<string, unknown>[] =>
  JSON.parse(window.localStorage.getItem(POST_LAUNCH_REVIEWS_KEY) ?? '[]');

describe('localStorage: post-launch reviews saved by an older version', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('read as Final when the project is completed, else Initial, and keep that answer', async () => {
    const done = makeProject({ id: 'done', stage: 'post-launch', status: 'completed' });
    const open = makeProject({ id: 'open', stage: 'post-launch', status: 'active' });
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify([done, open]));
    window.localStorage.setItem(
      POST_LAUNCH_REVIEWS_KEY,
      JSON.stringify([legacyReview('plr-done', 'done'), legacyReview('plr-open', 'open')]),
    );

    const reviews = await localStorageDAL.postLaunchReviews.list();

    expect(reviews.map((r) => [r.id, r.reviewType])).toEqual([
      ['plr-done', 'final'],
      ['plr-open', 'initial'],
    ]);
    expect(storedReviews().map((r) => r['reviewType'])).toEqual(['final', 'initial']);

    // Reopening the project later does not turn its Final review into an Initial one.
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify([{ ...done, status: 'active' }, open]));
    expect((await localStorageDAL.postLaunchReviews.list()).map((r) => r.reviewType)).toEqual(['final', 'initial']);
    expect(getStorageFailures()).toEqual([]);
  });

  it('stay unsaved while the projects cannot be read, since their type would be a guess', async () => {
    window.localStorage.setItem(PROJECTS_KEY, '{not json');
    const legacy = JSON.stringify([legacyReview('plr-done', 'done')]);
    window.localStorage.setItem(POST_LAUNCH_REVIEWS_KEY, legacy);

    await localStorageDAL.postLaunchReviews.list();

    expect(getStorageFailures().map((failure) => failure.key)).toContain(POST_LAUNCH_REVIEWS_KEY);
    expect(window.localStorage.getItem(POST_LAUNCH_REVIEWS_KEY)).toBe(legacy);
  });

  it('survive deleting another project', async () => {
    const done = makeProject({ id: 'done', status: 'completed' });
    const gone = makeProject({ id: 'gone' });
    window.localStorage.setItem(PROJECTS_KEY, JSON.stringify([done, gone]));
    window.localStorage.setItem(POST_LAUNCH_REVIEWS_KEY, JSON.stringify([legacyReview('plr-done', 'done')]));

    await localStorageDAL.projects.delete('gone');

    expect(storedReviews()).toEqual([expect.objectContaining({ id: 'plr-done', reviewType: 'final' })]);
  });
});
