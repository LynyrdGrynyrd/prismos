'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { Pencil, Printer, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { byReviewed, reopensProject, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { launchResults } from '@/modules/gates/model/value-realization';
import { allows } from '@/platform/auth/permissions';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { focusPageHeading } from '@/shared/lib/focus';
import { formatDate, labelize } from '@/shared/lib/format-utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { reviewSheetPath } from './gate-review-meta';
import { LaunchResults } from './LaunchResults';
import { Lessons } from './Lessons';
import { PostLaunchReviewForm } from './PostLaunchReviewForm';
import { usePostLaunchReviews } from './use-post-launch-reviews';

/** Whether the launch met its financial objectives, in words with an icon. */
export function VerdictBadge({ met }: { met: boolean }) {
  return <StatusBadge tone={met ? 'success' : 'danger'}>{met ? 'Objectives Met' : 'Objectives Missed'}</StatusBadge>;
}

function DeleteReview({ review, name, reopens, onDeleted }: { review: PostLaunchReview; name: string; reopens: boolean; onDeleted: () => void }) {
  const deletePostLaunchReview = useStore((s) => s.deletePostLaunchReview);
  const deleted = useRef(false);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs" aria-label={`Delete the ${name}`}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        // The review took its Delete button with it.
        onCloseAutoFocus={(event) => {
          if (!deleted.current) return;
          event.preventDefault();
          onDeleted();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Delete the {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its results and lessons go with it.{reopens && ' The project becomes active again.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              deleted.current = true;
              // A refused delete says why and puts the review back.
              void deletePostLaunchReview(review.id).then((gone) => gone && toast.success('Post-launch review deleted.'));
            }}
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ReviewCard({ review, reopens, canEdit, onDeleted }: { review: PostLaunchReview; reopens: boolean; canEdit: boolean; onDeleted: () => void }) {
  const [editing, setEditing] = useState(false);
  const name = `${labelize(review.reviewType)} review of ${formatDate(review.reviewedAt)}`;
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{labelize(review.reviewType)}</span>
            <span className="text-muted-foreground">
              {formatDate(review.reviewedAt)} · {review.reviewedBy}
            </span>
            <VerdictBadge met={review.metFinancialObjectives} />
          </div>
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <>
                <Button size="sm" variant="outline" className="h-7 text-xs" aria-label={`Edit the ${name}`} onClick={() => setEditing(true)}>
                  <Pencil aria-hidden="true" />
                  Edit
                </Button>
                <DeleteReview review={review} name={name} reopens={reopens} onDeleted={onDeleted} />
              </>
            )}
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link href={reviewSheetPath(review.projectId, review.id)} aria-label={`Print the ${name}`}>
                <Printer aria-hidden="true" />
                Print
              </Link>
            </Button>
          </div>
        </div>
        <LaunchResults results={launchResults(review)} />
        <Lessons review={review} />
        <PostLaunchReviewForm projectId={review.projectId} open={editing} onOpenChange={setEditing} review={review} />
      </CardContent>
    </Card>
  );
}

/** The project's post-launch reviews with their lessons, latest first: the point of holding one. Nothing before the first. */
export function PostLaunchReviews({ projectId, disabled = false }: { projectId: string; disabled?: boolean }) {
  const { reviews: all } = usePostLaunchReviews();
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const reviews = useMemo(() => all.filter((r) => r.projectId === projectId).toSorted((a, b) => byReviewed(b, a)), [all, projectId]);
  const section = useRef<HTMLElement>(null);
  if (!project || reviews.length === 0) return null;
  return (
    <section ref={section} tabIndex={-1} aria-label="Post-Launch Reviews" className="flex flex-col gap-3 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
      <SectionHeader title="Post-Launch Reviews" className="mb-0" />
      {reviews.map((review) => (
        <ReviewCard
          key={review.id}
          review={review}
          reopens={reopensProject(review, reviews, project)}
          canEdit={canEdit && !disabled}
          onDeleted={() => (section.current?.isConnected ? section.current.focus() : focusPageHeading())}
        />
      ))}
    </section>
  );
}
