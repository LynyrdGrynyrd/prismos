'use client';

import { memo, useState } from 'react';
import { ArrowRightCircle, ArrowUpCircle, Eye, ThumbsUp, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate, labelize } from '@/lib/format-utils';
import type { Idea } from '@/types/idea';

function statusVariant(status: Idea['status']) {
  if (status === 'promoted') return 'default' as const;
  if (status === 'declined') return 'destructive' as const;
  if (status === 'under-review') return 'secondary' as const;
  return 'outline' as const;
}

export const IdeaCard = memo(function IdeaCard({
  idea,
  onStartReview,
  onPromote,
  onDecline,
  onVote,
  onViewProject,
}: {
  idea: Idea;
  onStartReview: (id: string) => void;
  onPromote: (id: string) => void;
  onDecline: (id: string, reason: string) => void;
  onVote: (id: string, rating: number) => void;
  onViewProject?: (idea: Idea) => void;
}) {
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');

  const averageRating = typeof idea.averageRating === 'number'
    ? idea.averageRating.toFixed(1)
    : 'Not scored';

  return (
    <>
      <Card className="flex h-full flex-col border-border/60 shadow-sm transition-all hover:shadow-md">
        <CardHeader className="space-y-3 p-5 pb-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="text-lg font-semibold leading-tight">{idea.title}</h3>
            <Badge variant={statusVariant(idea.status)}>{labelize(idea.status)}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{labelize(idea.source)}</Badge>
            <Badge variant="secondary">Rating {averageRating}</Badge>
          </div>
        </CardHeader>

        <CardContent className="flex-1 space-y-4 p-5 pt-2">
          <p className="line-clamp-4 text-sm text-muted-foreground">{idea.description}</p>
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>Submitted by <span className="font-medium text-foreground">{idea.submittedBy}</span></p>
            <p>{formatDate(idea.timestamp)}</p>
            {idea.nominatedBy?.name ? (
              <p>Nominated by {idea.nominatedBy.name}</p>
            ) : null}
          </div>
          {idea.declineReason ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">Decline reason:</span> {idea.declineReason}
            </div>
          ) : null}
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t p-4">
          <div className="flex items-center gap-2">
            {[6, 8, 10].map((rating) => (
              <Button key={rating} variant="ghost" size="sm" aria-label={`Rate ${rating} out of 10`} onClick={() => onVote(idea.id, rating)}>
                <ThumbsUp className="h-4 w-4" />
                {rating}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {idea.status === 'submitted' ? (
              <Button size="sm" onClick={() => onStartReview(idea.id)}>
                <ArrowRightCircle className="h-4 w-4" />
                Start Review
              </Button>
            ) : null}

            {idea.status === 'under-review' ? (
              <>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm">
                      <ArrowUpCircle className="h-4 w-4" />
                      Promote
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Promote idea to project?</AlertDialogTitle>
                      <AlertDialogDescription>This will create a new project from &quot;{idea.title}&quot; and mark this idea as promoted.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => onPromote(idea.id)}>Promote</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button variant="outline" size="sm" onClick={() => setDeclineOpen(true)}>
                  <XCircle className="h-4 w-4" />
                  Decline
                </Button>
              </>
            ) : null}

            {idea.status === 'promoted' ? (
              <Button variant="outline" size="sm" onClick={() => onViewProject?.(idea)}>
                <Eye className="h-4 w-4" />
                View Project
              </Button>
            ) : null}

            {idea.status === 'declined' ? (
              <Badge variant="outline" className="text-muted-foreground">Closed</Badge>
            ) : null}
          </div>
        </CardFooter>
      </Card>

      <Dialog open={declineOpen} onOpenChange={setDeclineOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline idea</DialogTitle>
            <DialogDescription>Capture a reason so the pipeline history stays useful.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="decline-reason">Reason for decline</Label>
            <Input
              id="decline-reason"
              value={declineReason}
              onChange={(event) => setDeclineReason(event.target.value)}
              placeholder="Reason for decline"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDeclineOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                onDecline(idea.id, declineReason.trim() || 'No reason provided');
                setDeclineReason('');
                setDeclineOpen(false);
              }}
            >
              Confirm Decline
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
});
