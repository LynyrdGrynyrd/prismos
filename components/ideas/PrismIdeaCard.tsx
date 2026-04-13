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
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import type { IdeaModel, IdeaStatus } from '@/types/idea-model';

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

  return (
    <Card
      className={[
        'flex flex-col',
        isUnderReview ? 'cursor-pointer transition-shadow hover:shadow-md' : '',
      ].join(' ')}
      onClick={isUnderReview ? () => onOpenReview(idea) : undefined}
      role={isUnderReview ? 'button' : undefined}
      tabIndex={isUnderReview ? 0 : undefined}
      onKeyDown={
        isUnderReview
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                onOpenReview(idea);
              }
            }
          : undefined
      }
      aria-label={isUnderReview ? `Open review for ${idea.title}` : undefined}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="leading-snug font-semibold text-[#1e3a5f]">{idea.title}</h3>
          <StatusBadge status={idea.status} />
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 pb-3">
        <p className="line-clamp-2 text-sm text-muted-foreground">{idea.description}</p>

        {idea.score !== undefined && (
          <p className="text-sm font-medium text-[#1e3a5f]">
            Score: {idea.score.toFixed(1)}/10
          </p>
        )}

        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Lightbulb className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>
            {idea.submittedBy} &middot; {submittedDate}
          </span>
        </div>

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
            className="border-[#1e3a5f] text-[#1e3a5f] hover:bg-[#1e3a5f]/10"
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
            className="border-[#1e3a5f] text-[#1e3a5f] hover:bg-[#1e3a5f]/10"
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
            <Link href="/pipeline">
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
