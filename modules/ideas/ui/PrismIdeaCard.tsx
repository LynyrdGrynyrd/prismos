'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Lightbulb,
  RotateCcw,
  Search,
  Tag,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/shared/ui/card';
import type { IdeaModel, IdeaStatus } from '@/modules/ideas/model/idea-model';
import { formatDate } from '@/shared/lib/format-utils';

/** The card's element id: the page focuses its action after a review or a reopen. */
export function ideaCardId(id: string): string {
  return `idea-card-${id}`;
}

interface PrismIdeaCardProps {
  idea: IdeaModel;
  /** Opens the review dialog: Start Review, Continue Review, or a click on an idea under review. */
  onReview: (idea: IdeaModel) => void;
  onReopen: (id: string) => void;
}

/** The idea's status in the shared badge's tones, which define a dark theme too (C-26). */
function IdeaStatusBadge({ status }: { status: IdeaStatus }) {
  switch (status) {
    case 'submitted':
      return (
        <StatusBadge tone="neutral" icon={Clock}>
          Submitted
        </StatusBadge>
      );
    case 'under-review':
      return (
        <StatusBadge tone="warning" icon={Search}>
          Under Review
        </StatusBadge>
      );
    case 'promoted':
      return (
        <StatusBadge tone="success" icon={ThumbsUp}>
          Promoted
        </StatusBadge>
      );
    case 'declined':
      return (
        <StatusBadge tone="danger" icon={ThumbsDown}>
          Declined
        </StatusBadge>
      );
  }
}

export function PrismIdeaCard({
  idea,
  onReview,
  onReopen,
}: PrismIdeaCardProps) {
  const submittedDate = new Date(idea.submittedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  // Reviews are a director's (manage:ideas), as the API has it (D-02).
  const canManage = useStore((s) => allows(s.viewerRole, 'manage:ideas'));
  const isUnderReview = canManage && idea.status === 'under-review';
  // A decision's record: the reason the decline required, the notes and who decided (C-09).
  const isDecided = idea.status === 'promoted' || idea.status === 'declined';
  const reviewed = [idea.reviewedBy && `by ${idea.reviewedBy}`, idea.reviewedAt && formatDate(idea.reviewedAt)]
    .filter(Boolean)
    .join(' · ');

  return (
    <Card
      id={ideaCardId(idea.id)}
      className={[
        // A long word in a title, tag or reason wraps instead of widening the page (C-08).
        'flex min-w-0 flex-col [overflow-wrap:anywhere]',
        isUnderReview ? 'cursor-pointer transition-shadow hover:shadow-md' : '',
      ].join(' ')}
      // A mouse shortcut only: the Continue Review button is the keyboard path, so the card
      // itself is not a button (nested interactive controls confuse screen readers).
      onClick={isUnderReview ? () => onReview(idea) : undefined}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 leading-snug font-semibold text-navy-800 dark:text-slate-100">{idea.title}</h2>
          <div className="shrink-0">
            <IdeaStatusBadge status={idea.status} />
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 pb-3">
        <p className="line-clamp-2 text-sm text-muted-foreground">{idea.description}</p>

        {idea.score !== undefined && (
          <p className="text-sm font-medium text-navy-800 dark:text-slate-100">
            Score: {idea.score.toFixed(1)}/10
          </p>
        )}

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lightbulb className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {idea.submittedBy} &middot; {submittedDate}
          </span>
        </div>

        {idea.status === 'declined' && idea.declineReason && (
          <p className="text-sm">
            <span className="font-medium">Decline reason:</span> {idea.declineReason}
          </p>
        )}

        {isDecided && idea.reviewNotes && (
          <p className="text-sm">
            <span className="font-medium">Review notes:</span> {idea.reviewNotes}
          </p>
        )}

        {isDecided && reviewed !== '' && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Reviewed {reviewed}</span>
          </div>
        )}

        {idea.tags && idea.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1" aria-label="Tags">
            <Tag className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
            {idea.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 pt-0">
        {canManage && idea.status === 'submitted' && (
          <Button
            size="sm"
            variant="outline"
            className="border-navy-800 text-navy-800 hover:bg-navy-800/10 dark:border-slate-500 dark:text-slate-100"
            onClick={(event) => {
              event.stopPropagation();
              onReview(idea);
            }}
          >
            Start Review
          </Button>
        )}

        {isUnderReview && (
          <Button
            size="sm"
            variant="outline"
            className="border-navy-800 text-navy-800 hover:bg-navy-800/10 dark:border-slate-500 dark:text-slate-100"
            onClick={(event) => {
              event.stopPropagation();
              onReview(idea);
            }}
          >
            Continue Review
          </Button>
        )}

        {idea.status === 'promoted' && idea.promotedToProjectId && (
          <Button size="sm" variant="outline" asChild>
            <Link href={`/pipeline/${idea.promotedToProjectId}`}>
              View Project
              <ArrowRight className="ml-1 h-3 w-3" aria-hidden="true" />
            </Link>
          </Button>
        )}

        {canManage && idea.status === 'declined' && (
          <Button size="sm" variant="outline" onClick={() => onReopen(idea.id)}>
            <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" />
            Reopen
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
