'use client';

import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { Check, X, Pause, RefreshCw, ChevronDown, ChevronUp, ClipboardList, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useStore } from '@/store';
import type { GateReviewDecision, GateReviewRecord } from '@/types/gate-review';

interface Props {
  projectId: string;
}

const DECISION_META: Record<
  GateReviewDecision,
  { label: string; icon: React.ReactNode; badgeClass: string }
> = {
  go: {
    label: 'Go',
    icon: <Check className="h-3.5 w-3.5" aria-hidden="true" />,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
  },
  kill: {
    label: 'Kill',
    icon: <X className="h-3.5 w-3.5" aria-hidden="true" />,
    badgeClass: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300',
  },
  hold: {
    label: 'Hold',
    icon: <Pause className="h-3.5 w-3.5" aria-hidden="true" />,
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  },
  recycle: {
    label: 'Recycle',
    icon: <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />,
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
  },
};

function ReviewCard({ review }: { review: GateReviewRecord }) {
  const [expanded, setExpanded] = useState(false);
  const meta = DECISION_META[review.decision];
  const dateStr = new Date(review.reviewDate).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const rationaleExcerpt =
    review.rationale.length > 120
      ? review.rationale.slice(0, 120) + '...'
      : review.rationale;

  const totalDeliverables = review.deliverables.length;
  const completeDeliverables = review.deliverables.filter((d) => d.complete).length;
  const allComplete = totalDeliverables > 0 && completeDeliverables === totalDeliverables;
  const totalSignOffs = review.attendees.length;
  const signedOffCount = review.attendees.filter((a) => a.signedOff).length;

  return (
    <div className="relative pl-6">
      {/* Timeline dot */}
      <span
        className="absolute left-0 top-3 h-3 w-3 rounded-full border-2 border-[#1e3a5f] bg-background"
        aria-hidden="true"
      />

      <Card className="mb-4">
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Gate {review.gateNumber}
                </span>
                <span className="text-xs text-muted-foreground">{dateStr}</span>
                <Badge
                  variant="outline"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold border ${meta.badgeClass}`}
                >
                  {meta.icon}
                  {meta.label}
                </Badge>
                {totalDeliverables > 0 && (
                  <Badge
                    variant="outline"
                    role="status"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium ${
                      allComplete
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300'
                    }`}
                    aria-label={`${completeDeliverables} of ${totalDeliverables} deliverables complete`}
                  >
                    {allComplete ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ClipboardList className="h-3 w-3" aria-hidden="true" />
                    )}
                    {completeDeliverables}/{totalDeliverables} deliverables
                  </Badge>
                )}
                {totalSignOffs > 0 && (
                  <Badge
                    variant="outline"
                    role="status"
                    className="inline-flex items-center gap-1 border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300"
                    aria-label={`${signedOffCount} of ${totalSignOffs} attendees signed off`}
                  >
                    <Users className="h-3 w-3" aria-hidden="true" />
                    {signedOffCount}/{totalSignOffs} signed
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {expanded ? review.rationale : rationaleExcerpt}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Collapse review details' : 'Expand review details'}
              className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {expanded && (
            <div className="mt-4 space-y-4 border-t pt-4">
              {/* Attendees */}
              {review.attendees.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Attendees
                  </p>
                  <ul className="space-y-1" aria-label="Attendees">
                    {review.attendees.map((att) => (
                      <li key={att.id} className="flex items-center gap-2 text-sm">
                        {att.signedOff ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-label="Signed off" />
                        ) : (
                          <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" aria-label="Pending sign-off" />
                        )}
                        <span className="font-medium">{att.name}</span>
                        <span className="text-xs text-muted-foreground">{att.role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Deliverables */}
              {review.deliverables.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Deliverables
                  </p>
                  <ul className="space-y-1" aria-label="Deliverables">
                    {review.deliverables.map((d) => (
                      <li key={d.id} className="flex items-center gap-2 text-sm">
                        {d.complete ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-label="Complete" />
                        ) : (
                          <X className="h-3.5 w-3.5 text-red-500" aria-label="Incomplete" />
                        )}
                        <span className={d.complete ? 'text-muted-foreground line-through' : ''}>
                          {d.label}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Minutes */}
              {review.minutesSummary && (
                <div>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Meeting Minutes
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {review.minutesSummary}
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function GateReviewHistory({ projectId }: Props) {
  const { allReviews, isGateReviewsHydrated, loadGateReviews } = useStore(
    useShallow((s) => ({
      allReviews: s.gateReviews,
      isGateReviewsHydrated: s.isGateReviewsHydrated,
      loadGateReviews: s.loadGateReviews,
    })),
  );

  useEffect(() => {
    if (!isGateReviewsHydrated) {
      void loadGateReviews();
    }
  }, [isGateReviewsHydrated, loadGateReviews]);

  const reviews = useMemo(
    () =>
      allReviews
        .filter((r) => r.projectId === projectId)
        .slice()
        .sort((a, b) => new Date(b.reviewDate).getTime() - new Date(a.reviewDate).getTime()),
    [allReviews, projectId],
  );

  if (!isGateReviewsHydrated) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-10 text-center">
        <ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-muted-foreground">Loading gate reviews...</p>
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-10 text-center">
        <ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-muted-foreground">No gate reviews recorded yet</p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Timeline bar */}
      <div
        className="absolute left-[5px] top-3 bottom-3 w-px bg-border"
        aria-hidden="true"
      />
      <div className="space-y-0" aria-label="Gate review history" role="list">
        {reviews.map((review) => (
          <div key={review.id} role="listitem">
            <ReviewCard review={review} />
          </div>
        ))}
      </div>
    </div>
  );
}
