'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, ChevronDown, ChevronUp, ClipboardList, CornerDownRight, Printer, Users, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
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
import { formatDate, labelize, todayIso } from '@/shared/lib/format-utils';
import { useStore } from '@/composition/store';
import { conditionStatus, linkedCustomer, projectConditions } from '@/modules/gates/model/gate-conditions';
import { byRecorded, withSignOff, type GateProjectState, type GateReviewRecord } from '@/modules/gates/model/gate-review';
import { getStageLabel, type PrismProject, type ProcessVariant } from '@/modules/projects/model';
import { allows } from '@/platform/auth/permissions';
import { CriteriaAnswers } from './recorded-answers';
import { GATE_REVIEW_DECISION_META, decisionText, reviewSheetPath } from './gate-review-meta';
import { ConditionStatusLabel, ConditionText, useGateReviews } from './GateConditions';

interface Props {
  projectId: string;
  /** While the project form is in edit mode: its save would overwrite an undo's effect. */
  disabled?: boolean;
  /** Takes the focus when an undo takes its own button away. */
  onFocusLost?: (() => void) | undefined;
}

/** Undo the latest decision, after a confirm: the review goes and the project returns to `before`. */
function UndoDecision({
  review,
  before,
  variant,
  disabled,
  onFocusLost,
}: {
  review: GateReviewRecord;
  before: GateProjectState;
  variant: ProcessVariant | undefined;
  disabled: boolean;
  onFocusLost: (() => void) | undefined;
}) {
  const deleteGateReview = useStore((s) => s.deleteGateReview);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = GATE_REVIEW_DECISION_META[review.decision].label;
  const statusChange =
    review.after && review.after.status !== before.status ? ` Its status goes back to ${labelize(before.status)}.` : '';
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button ref={trigger} size="sm" variant="outline" className="h-7 shrink-0 text-xs" disabled={disabled}>
          Undo decision
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (trigger.current?.isConnected || !onFocusLost) return;
          event.preventDefault();
          onFocusLost();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            Undo the Gate {review.gateNumber} {label}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Deletes this review and returns the project to {getStageLabel(before.stage, variant)} at Gate {before.gateNumber}.
            {statusChange}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              deleteGateReview(review.id, (undone) => undone && toast.success(`Gate ${review.gateNumber} ${label} undone.`));
            }}
          >
            Undo decision
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** A review's conditions: each with its status, or the later gate that restated it; Mark met where no customer stage meets it. */
function ReviewConditions({
  review,
  project,
  homes,
}: {
  review: GateReviewRecord;
  project: Pick<PrismProject, 'customerQualifications'>;
  homes: ReadonlyMap<string, GateReviewRecord>;
}) {
  const markGateConditionMet = useStore((s) => s.markGateConditionMet);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const today = todayIso();
  return (
    <ul aria-label="Conditions" className="mt-2 flex flex-col gap-1.5">
      {review.conditions?.map((condition) => {
        const home = homes.get(condition.id);
        const status = conditionStatus(condition, project, today);
        return (
          <li key={condition.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {home && home.id !== review.id ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium">
                <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                Restated at Gate {home.gateNumber}
              </span>
            ) : (
              <ConditionStatusLabel status={status} />
            )}
            <ConditionText condition={condition} project={project} />
            {canEdit && home?.id === review.id && status !== 'met' && !linkedCustomer(condition, project) && (
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-xs"
                aria-label={`Mark met: ${condition.text}`}
                onClick={() => markGateConditionMet(review.id, condition.id)}
              >
                Mark met
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ReviewCard({
  review,
  latest,
  disabled,
  project,
  homes,
  onFocusLost,
}: {
  review: GateReviewRecord;
  latest: boolean;
  disabled: boolean;
  onFocusLost: (() => void) | undefined;
  project: Pick<PrismProject, 'customerQualifications'> & { processVariant?: ProcessVariant };
  homes: ReadonlyMap<string, GateReviewRecord>;
}) {
  const updateGateReview = useStore((s) => s.updateGateReview);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const [expanded, setExpanded] = useState(false);
  const meta = GATE_REVIEW_DECISION_META[review.decision];
  const dateStr = formatDate(review.reviewDate);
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
        className="absolute left-0 top-3 h-3 w-3 rounded-full border-2 border-primary bg-background"
        aria-hidden="true"
      />

      <Card className="mb-4">
        <CardContent className="pt-4 pb-3">
          <div className="flex flex-wrap items-start justify-end gap-3">
            <div className="min-w-0 flex-1 basis-64">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Gate {review.gateNumber}
                </span>
                <span className="text-xs text-muted-foreground">{dateStr}</span>
                <Badge
                  variant="outline"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold border ${meta.badgeClass}`}
                >
                  {meta.icon({ className: 'h-3.5 w-3.5' })}
                  {decisionText(review)}
                </Badge>
                {totalDeliverables > 0 && (
                  <Badge
                    variant="outline"
                    role="status"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium ${
                      allComplete
                        ? 'border-success/40 bg-success/10 text-success'
                        : 'border-warning/40 bg-warning/10 text-warning'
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
                    className="inline-flex items-center gap-1 border-border bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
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
              {review.conditions && review.conditions.length > 0 && (
                <ReviewConditions review={review} project={project} homes={homes} />
              )}
            </div>

            {latest && review.before && <UndoDecision review={review} before={review.before} variant={project.processVariant} disabled={disabled} onFocusLost={onFocusLost} />}
            <Button asChild size="sm" variant="outline" className="h-7 shrink-0 text-xs">
              <Link href={reviewSheetPath(review.projectId, review.id)} aria-label={`Print the Gate ${review.gateNumber} review of ${dateStr}`}>
                <Printer aria-hidden="true" />
                Print
              </Link>
            </Button>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Collapse review details' : 'Expand review details'}
              className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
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
              <CriteriaAnswers mustMeet={review.mustMeet} shouldMeet={review.shouldMeet} />

              {/* Attendees */}
              {review.attendees.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Attendees
                  </p>
                  <ul className="space-y-1" aria-label="Attendees">
                    {review.attendees.map((att) => (
                      <li key={att.id}>
                        {/* People sign the printed page, which exists only once the decision is recorded. */}
                        <Label className="flex min-h-6 cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            checked={att.signedOff}
                            disabled={!canEdit}
                            aria-label={`${att.name} sign-off`}
                            onCheckedChange={(signedOff) =>
                              void updateGateReview(review.id, {
                                attendees: review.attendees.map((a) => (a.id === att.id ? withSignOff(a, signedOff === true, new Date().toISOString()) : a)),
                              })
                            }
                          />
                          <span className="font-medium">{att.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {[att.role, att.signedAt && formatDate(att.signedAt), att.signedBy && `recorded by ${att.signedBy}`].filter(Boolean).join(' · ')}
                          </span>
                        </Label>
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
                          <Check className="h-3.5 w-3.5 text-success" aria-label="Complete" />
                        ) : (
                          <X className="h-3.5 w-3.5 text-destructive" aria-label="Incomplete" />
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

export function GateReviewHistory({ projectId, disabled = false, onFocusLost }: Props) {
  const { reviews: allReviews, hydrated } = useGateReviews();
  const failed = useStore((s) => s.loadFailures.includes('gateReviews'));
  const reviews = useMemo(
    () =>
      allReviews
        .filter((r) => r.projectId === projectId)
        .toSorted((a, b) => new Date(b.reviewDate).getTime() - new Date(a.reviewDate).getTime()),
    [allReviews, projectId],
  );
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId)) ?? {};
  // Each condition lives in the latest review holding it.
  const homes = useMemo(
    () => new Map(projectConditions(allReviews, projectId).map(({ condition, review }) => [condition.id, review])),
    [allReviews, projectId],
  );
  // The latest by when it was recorded, from the store's order, as deleteGateReview decides it.
  const latestId = allReviews.filter((r) => r.projectId === projectId).toSorted(byRecorded).at(-1)?.id;

  if (!hydrated || reviews.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-10 text-center">
        <ClipboardList className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium text-muted-foreground">
          {failed ? 'Gate reviews could not be loaded.' : hydrated ? 'No gate reviews recorded yet' : 'Loading gate reviews...'}
        </p>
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
            <ReviewCard review={review} latest={review.id === latestId} disabled={disabled} project={project} homes={homes} onFocusLost={onFocusLost} />
          </div>
        ))}
      </div>
    </div>
  );
}
