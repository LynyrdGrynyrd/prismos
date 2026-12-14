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
import { Badge } from '@/shared/ui/badge';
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
  onStartReview: (idea: IdeaModel) => void;
  onOpenReview: (idea: IdeaModel) => void;
  onReopen: (id: string) => void;
}

function StatusBadge({ status }: { status: IdeaStatus }) {
  switch (status) {
    case 'submitted':
      return (
        <Badge variant="secondary" className="flex items-center gap-1">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Submitted
        </Badge>
      );
    case 'under-review':
      return (
        <Badge className="flex items-center gap-1 bg-amber-100 text-amber-800 hover:bg-amber-100">
          <Search className="h-3 w-3" aria-hidden="true" />
          Under Review
        </Badge>
      );
    case 'promoted':
      return (
        <Badge className="flex items-center gap-1 bg-green-100 text-green-800 hover:bg-green-100">
          <ThumbsUp className="h-3 w-3" aria-hidden="true" />
          Promoted
        </Badge>
      );
    case 'declined':
      return (
        <Badge className="flex items-center gap-1 bg-red-100 text-red-800 hover:bg-red-100">
          <ThumbsDown className="h-3 w-3" aria-hidden="true" />
          Declined
        </Badge>
      );
  }
}

export function PrismIdeaCard({
  idea,
  onStartReview,
  onOpenReview,
  onReopen,
}: PrismIdeaCardProps) {
  const submittedDate = new Date(idea.submittedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const isUnderReview = idea.status === 'under-review';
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
      onClick={isUnderReview ? () => onOpenReview(idea) : undefined}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 leading-snug font-semibold text-navy-800 dark:text-slate-100">{idea.title}</h2>
          <div className="shrink-0">
            <StatusBadge status={idea.status} />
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
                className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 pt-0">
        {idea.status === 'submitted' && (
          <Button
            size="sm"
            variant="outline"
            className="border-navy-800 text-navy-800 dark:text-slate-100 hover:bg-navy-800/10"
            onClick={(event) => {
              event.stopPropagation();
              onStartReview(idea);
            }}
          >
            Start Review
          </Button>
        )}

        {idea.status === 'under-review' && (
          <Button
            size="sm"
            variant="outline"
            className="border-navy-800 text-navy-800 dark:text-slate-100 hover:bg-navy-800/10"
            onClick={(event) => {
              event.stopPropagation();
              onOpenReview(idea);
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

        {idea.status === 'declined' && (
          <Button size="sm" variant="outline" onClick={() => onReopen(idea.id)}>
            <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" />
            Reopen
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
