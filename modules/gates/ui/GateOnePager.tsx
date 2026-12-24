'use client';

import Link from 'next/link';
import { useStore } from '@/composition/store';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { useGateReviews } from './GateConditions';
import { GateSheet } from './GateSheet';
import { PostLaunchSheet } from './PostLaunchSheet';
import { RecordedReviewSheet } from './RecordedReviewSheet';
import { usePostLaunchReviews } from './use-post-launch-reviews';

/**
 * A project's printed page: the sheet for the coming gate, or, given `reviewId` (`?review=`), the
 * recorded gate decision or post-launch review of that id.
 */
export function GateOnePager({ projectId, reviewId }: { projectId: string; reviewId?: string | undefined }) {
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const gates = useGateReviews();
  const launches = usePostLaunchReviews();
  const failed = useStore((s) => s.loadFailures.includes('gateReviews') || s.loadFailures.includes('postLaunchReviews'));
  if (!project) return <ProjectNotFound />;
  if (reviewId === undefined) return <GateSheet project={project} />;

  const review = gates.reviews.find((r) => r.id === reviewId && r.projectId === projectId);
  if (review) return <RecordedReviewSheet project={project} review={review} />;
  const launch = launches.reviews.find((r) => r.id === reviewId && r.projectId === projectId);
  if (launch) return <PostLaunchSheet project={project} review={launch} />;
  return (
    <>
      <ProjectHeader project={project} current="one-pager" />
      {gates.hydrated && launches.hydrated ? (
        <p className="mt-6 text-sm">
          This review is no longer recorded.{' '}
          <Link href={`/pipeline/${projectId}/one-pager`} className="font-medium underline">
            Open the sheet for the coming gate
          </Link>
        </p>
      ) : (
        <p role="status" className="mt-6 text-sm text-muted-foreground">{failed ? 'This review could not be loaded.' : 'Loading the review...'}</p>
      )}
    </>
  );
}
