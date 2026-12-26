'use client';

import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, TrendingDown } from 'lucide-react';
import { useStore } from '@/composition/store';
import { chanceOfGain, ecvOutcomes, formatChance } from '@/modules/financials/model';
import { GateReviewDialog } from '@/modules/gates/ui/GateReviewDialog';
import { PostLaunchBanner } from '@/modules/gates/ui/PostLaunchBanner';
import { usePostLaunchReviews } from '@/modules/gates/ui/use-post-launch-reviews';
import { formatPs, PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import {
  closingGate,
  currentEvaluation,
  ecvGate,
  getStageLabel,
  isActiveProject,
  isPrismComplete,
  isProductProject,
  nextStep,
  noEcvReason,
  PROCESS_VARIANT_LABELS,
  TRACK_TYPE_LABELS,
  type NextStep,
  stageChanceAgainstPrism,
  type PrismProject,
} from '@/modules/projects/model';
import { editHref } from '@/modules/projects/ui/edit-link';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import { latestSparkResult } from '@/modules/strategy/model';
import { allows } from '@/platform/auth/permissions';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { Term, TermText } from '@/shared/components/Term';
import { formatCurrencyShort, formatDate, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { TERMS, type TermId } from '@/shared/lib/terms';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

/** A figure under its name, which opens its definition: two chances side by side say what each comes from. */
function Figure({ label, value, note, tour }: { label: string; value: ReactNode; note?: ReactNode; tour?: string }) {
  return (
    <div className="flex min-w-0 flex-col" {...(tour && { 'data-tour': tour })}>
      <dt className="text-xs text-muted-foreground">{label in TERMS ? <Term id={label as TermId} /> : <TermText>{label}</TermText>}</dt>
      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

/** A link into the edit form: a plain click opens it here, any other click goes where the link points. */
function EditLink({ projectId, field, onEdit, ...props }: { projectId: string; field: string; onEdit: (field: string) => void; className?: string; children: ReactNode }) {
  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onEdit(field);
  };
  return <Link {...props} href={editHref(projectId, field)} onClick={onClick} />;
}

/** The next step: a gate decision opens here, the rest link to where they are done. A post-launch review has its own banner. */
function NextStepAction({
  step,
  project,
  scoredCriteria,
  onEdit,
  onReviewing,
  onFocusLost,
}: {
  step: Exclude<NextStep, { kind: 'post-launch-review' }>;
  project: PrismProject;
  scoredCriteria: number;
  onEdit: (field: string) => void;
  /** Hears the gate review open and close. */
  onReviewing: (open: boolean) => void;
  /** Where focus goes when the decision takes its button away. */
  onFocusLost: () => void;
}) {
  // The review takes the open conditions to carry when it opens, so it waits for the reviews.
  const reviewsLoaded = useStore((s) => s.isGateReviewsHydrated);
  const page = `/pipeline/${project.id}`;
  const scorecard = isProductProject(project) ? 'PRISM' : 'SPARK';
  const arrow = <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />;
  const to = (href: string, text: string) => (
    <Button asChild size="sm">
      <Link href={href}>
        {text}
        {arrow}
      </Link>
    </Button>
  );
  const edit = (field: string, text: string) => (
    <Button asChild size="sm">
      <EditLink projectId={project.id} field={field} onEdit={onEdit}>
        {text}
        {arrow}
      </EditLink>
    </Button>
  );
  switch (step.kind) {
    case 'cash-flow':
      return to(`${page}/financials`, 'Enter a cash flow');
    case 'score':
      return to(`${page}/prism`, scoredCriteria > 0 ? `Finish ${scorecard}` : `Score ${scorecard}`);
    case 'decision':
      return (
        <GateReviewDialog
          projectId={project.id}
          gate={step.gate}
          onOpenChange={onReviewing}
          onFocusLost={onFocusLost}
          trigger={
            <Button size="sm" disabled={!reviewsLoaded}>
              Record the Gate {step.gate} decision
              {arrow}
            </Button>
          }
        />
      );
    case 'move':
      return edit('stage', `Move to ${getStageLabel(step.stage, project.processVariant)}`);
    case 'complete':
      return edit('status', 'Mark the project complete');
  }
}

/**
 * The answer first: where the project stands, what it is worth, how likely it is to succeed, its next
 * gate, and the one thing to do next.
 */
export function ProjectBand({
  project,
  onEdit,
  onPostLaunchReview,
}: {
  project: PrismProject;
  /** Opens the edit form at a field. */
  onEdit: (field: string) => void;
  onPostLaunchReview: () => void;
}) {
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const canScore = useStore((s) => allows(s.viewerRole, 'run:prism'));
  const card = useRef<HTMLDivElement>(null);
  const { reviews } = usePostLaunchReviews();
  const finalReviewDone = reviews.some((review) => review.projectId === project.id && review.reviewType === 'final');
  const gate = isActiveProject(project) ? closingGate(project.processVariant, project.stage) : null;
  const scorecards = useStore((s) => s.scorecards);

  const product = isProductProject(project);
  const spark = product ? null : latestSparkResult(scorecards, project.id, gate ?? project.gateNumber);
  const { financials } = project;
  const formulaGate = ecvGate(project);
  const noEcv = noEcvReason(project, formulaGate);
  const outcomes = noEcv === null ? ecvOutcomes(financials, formulaGate) : null;
  const calculations = currentEvaluation(project)?.calculations;
  const prism = calculations && isPrismComplete(calculations) ? calculations : null;
  const stageChance = stageChanceAgainstPrism(project);
  // A SPARK result at the gate under review, not the standing one of the gate before.
  const scored = product ? prism !== null : spark !== null && spark.gateNumber === (gate ?? spark.gateNumber);

  // Recording moves the project before the write lands: the review in progress stays the step until it closes.
  const [reviewing, setReviewing] = useState<NextStep | null>(null);
  const step = reviewing ?? nextStep(project, { scored, finalReviewDone });
  const canStep = step?.kind === 'score' ? canScore : canEdit;
  const nextGateDate = project.nextGateDate ?? (gate === null ? undefined : project.projectedGateDates?.[String(gate)]);

  return (
    <Card
      ref={card}
      role="region"
      aria-label="Summary"
      tabIndex={-1}
      className="flex flex-col gap-4 p-4 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{getStageLabel(project.stage, project.processVariant)}</Badge>
        <ProjectStatusBadge status={project.status} killReason={project.killReason} />
        <p className="text-sm text-muted-foreground">
          {[
            product && labelize(project.innovationType),
            `${TRACK_TYPE_LABELS[project.trackType]} track`,
            `${PROCESS_VARIANT_LABELS[project.processVariant]} process`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {step !== null && step.kind !== 'post-launch-review' && canStep && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 @min-[32rem]:ml-auto">
            <p className="whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground">Next step</p>
            <NextStepAction
              step={step}
              project={project}
              scoredCriteria={calculations?.scoredCriteria ?? 0}
              onEdit={onEdit}
              onReviewing={(open) => setReviewing(open ? step : null)}
              onFocusLost={() => card.current?.focus()}
            />
          </div>
        )}
      </div>
      {step?.kind === 'post-launch-review' && canEdit && <PostLaunchBanner onOpenReview={onPostLaunchReview} />}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 @min-[32rem]:grid-cols-3 @min-[60rem]:grid-cols-6">
        <Figure
          tour="ecv"
          label="ECV"
          value={
            outcomes === null || financials.ecv === null ? (
              NO_VALUE
            ) : financials.ecv < 0 ? (
              <span className="inline-flex items-center gap-1 text-destructive">
                <TrendingDown className="h-5 w-5 shrink-0" aria-hidden="true" />
                {formatCurrencyShort(financials.ecv)}
              </span>
            ) : (
              formatCurrencyShort(financials.ecv)
            )
          }
          note={noEcv ?? `${financials.ecv !== null && financials.ecv < 0 ? 'Negative on' : 'On'} average, Gate ${formulaGate} formula`}
        />
        {product && (
          <>
            <Figure label="Chance of a gain" value={outcomes === null ? NO_VALUE : formatChance(chanceOfGain(outcomes))} />
            <Figure
              label="PI"
              value={noEcv !== null || financials.productivityIndex === undefined ? NO_VALUE : financials.productivityIndex.toFixed(2)}
              {...(outcomes !== null && { note: `ECV per ${financials.resourcesRemainingUnit === 'dollars' ? 'dollar still to spend' : 'person-day still to come'}` })}
            />
            <Figure
              label="PRISM score"
              value={prism ? prism.totalScore.toFixed(1) : NO_VALUE}
              note={prism ? 'of 100' : `${calculations?.scoredCriteria ?? 0} of 7 scored`}
            />
            <Figure
              label={PS_PRISM_LABEL}
              value={prism ? formatPs(prism.ps) : NO_VALUE}
              {...(stageChance !== null && {
                note: (
                  <span className={cn('inline-flex items-start gap-1', STATUS_TONE.warning.text)}>
                    <STATUS_TONE.warning.Icon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    The stage chances give {stageChance}%
                  </span>
                ),
              })}
            />
          </>
        )}
        {!product && <Figure label="SPARK score" value={spark ? spark.total.toFixed(1) : NO_VALUE} {...(spark && { note: `of 100, Gate ${spark.gateNumber}` })} />}
        <Figure
          label="Next gate"
          value={gate === null ? NO_VALUE : `Gate ${gate}`}
          {...(gate !== null && {
            note: nextGateDate ? (
              formatDate(nextGateDate)
            ) : canEdit ? (
              <EditLink projectId={project.id} field="next-gate" onEdit={onEdit} className="underline underline-offset-2 hover:text-foreground">
                Set a date
              </EditLink>
            ) : (
              'No date'
            ),
          })}
        />
      </dl>

      {prism && <p className="text-xs text-muted-foreground">{PS_DISCLAIMER}</p>}
    </Card>
  );
}
