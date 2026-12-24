'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { CheckSquare } from 'lucide-react';
import { useStore } from '@/composition/store';
import { conditionStatus, heldConditions, linkedCustomer, projectConditions, type HeldCondition } from '@/modules/gates/model/gate-conditions';
import { gateCriteria, goBlockedBy, mustMeetGaps } from '@/modules/gates/model/gate-criteria';
import { gateNumbers, gateValueNote } from '@/modules/gates/model/gate-numbers';
import { recycleStages } from '@/modules/gates/model/decision-outcome';
import { ecoCheckItems } from '@/modules/gates/model/eco-design';
import {
  asksNextGateDate,
  conditionLinkOptions,
  decisionEffect,
  isDraftChanged,
  newReviewDraft,
  openRequired,
  restatedDraft,
  reviewDecision,
  reviewErrors,
  withMustMeets,
  withTypedEntries,
  type ReviewContext,
  type ReviewDraft,
  type ReviewField,
} from '@/modules/gates/model/review-draft';
import { isGoDecision } from '@/modules/gates/model/gate-review';
import { supplyCheckItems } from '@/modules/gates/model/supply-check';
import { FIELD_LABELS, PS_DISCLAIMER, getCanvasCompletionStatus, hasBriefRequirements } from '@/modules/prism/model';
import { LCA_STATUS_LABELS, LcaStatusSchema, getStageLabel, isProductProject, openRisksBySeverity, riskBand } from '@/modules/projects/model';
import type { PrismProject, StageGateStage } from '@/modules/projects/model';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { todayIso } from '@/shared/lib/format-utils';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { AttendeesEditor } from './AttendeesEditor';
import { ChecklistFieldset, answeredCount } from './Checklist';
import { ConditionsEditor } from './ConditionsEditor';
import { DecisionField } from './DecisionField';
import { DeliverablesEditor } from './DeliverablesEditor';
import { Disclosure } from './Disclosure';
import { focusFirstError } from './focus-first-error';
import { ConditionStatusLabel, ConditionText } from './GateConditions';
import { GateCriteriaFields } from './GateCriteriaFields';
import { GATE_REVIEW_DECISION_META, reviewSheetPath } from './gate-review-meta';

interface Props {
  projectId: string;
  gateNumber: number;
  onClose?: () => void;
  /** Cancel; closes like a recorded review when left out. */
  onCancel?: (() => void) | undefined;
  /** Whether anything entered would be lost on closing. */
  onDirtyChange?: (dirty: boolean) => void;
}

/** A suffix no other entry of the review holds. */
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

const NO_ERRORS: ReadonlyMap<ReviewField, string> = new Map();

/** What the gate meeting looks at before it decides: the numbers, the open high risks and a brief with gaps. */
function GateFacts({ project, gate }: { project: PrismProject; gate: number }) {
  const note = gateValueNote(project, gate);
  const highRisks = openRisksBySeverity(project.risks ?? []).filter((risk) => riskBand(risk) === 'high');
  const brief = getCanvasCompletionStatus(project, gate);
  const { danger, warning } = STATUS_TONE;
  return (
    <>
      <section aria-labelledby="gate-numbers-label" className="rounded-md border bg-muted/40 p-3">
        <p id="gate-numbers-label" className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          At Gate {gate}
        </p>
        <dl className="grid grid-cols-3 gap-x-4 gap-y-2">
          {gateNumbers(project, gate).map(({ term, value }) => (
            <div key={term}>
              <dt className="text-xs text-muted-foreground">{term}</dt>
              <dd className="font-semibold tabular-nums sm:text-lg">{value}</dd>
            </div>
          ))}
        </dl>
        {note && <p className="mt-2 text-sm">{note}</p>}
        {isProductProject(project) && <p className="mt-2 text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}
      </section>

      {highRisks.length > 0 && (
        <section aria-labelledby="gate-risks-label" className={cn('rounded-md border p-3', danger.callout)}>
          <p id="gate-risks-label" className={cn('mb-2 flex items-center gap-1 text-sm font-medium', danger.text)}>
            <danger.Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
            {highRisks.length === 1 ? '1 open high risk' : `${highRisks.length} open high risks`}
          </p>
          <ul className="grid gap-1 text-sm">
            {highRisks.map((risk) => (
              <li key={risk.id}>
                {risk.title}
                {risk.owner && <span className="text-muted-foreground"> · {risk.owner}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {hasBriefRequirements(brief) && !brief.complete && (
        <div role="status" className={cn('flex items-start gap-2 rounded-md border p-3 text-sm', warning.callout, warning.text)}>
          <warning.Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Project brief incomplete for Gate {gate}.</p>
            <p className="mt-0.5 text-xs">Missing: {brief.missing.map((f) => FIELD_LABELS[f.key]).join(', ')}.</p>
          </div>
        </div>
      )}
    </>
  );
}

/** Conditions set at earlier gates: a Go has each marked met or, under a Conditional Go, restated. */
function OpenConditions({
  carried,
  project,
  restatedIds,
  canRestate,
  onRestate,
  error,
}: {
  carried: HeldCondition[];
  project: PrismProject;
  restatedIds: ReadonlySet<string>;
  canRestate: boolean;
  onRestate: (condition: HeldCondition['condition']) => void;
  error: string | undefined;
}) {
  const markGateConditionMet = useStore((s) => s.markGateConditionMet);
  return (
    <fieldset data-invalid={error ? true : undefined} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Open Conditions</legend>
      <ul aria-label="Open conditions" className="flex flex-col gap-1.5">
        {carried.map(({ condition, review, status }) => {
          const isRestated = status !== 'met' && restatedIds.has(condition.id);
          const stillOpen = status !== 'met' && !isRestated;
          return (
            <li key={condition.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <ConditionStatusLabel status={status} />
              <ConditionText condition={condition} project={project} />
              {isRestated && <span className="text-xs font-medium text-muted-foreground">Restated</span>}
              {stillOpen && !linkedCustomer(condition, project) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-xs"
                  aria-label={`Mark met: ${condition.text}`}
                  onClick={() => markGateConditionMet(review.id, condition.id)}
                >
                  Mark met
                </Button>
              )}
              {stillOpen && canRestate && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-xs"
                  aria-label={`Restate: ${condition.text}`}
                  onClick={() => onRestate(condition)}
                >
                  Restate
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <FieldError>{error}</FieldError>}
    </fieldset>
  );
}

/**
 * Records a gate decision in the order the meeting runs: the numbers, the open high risks, the
 * criteria, the decision, its rationale and conditions, and the next gate date. The lists nobody
 * reads aloud follow, closed. What makes a review complete is `reviewErrors`.
 */
export function GateReviewForm({ projectId, ...props }: Props) {
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  return project ? <ReviewForm project={project} {...props} /> : null;
}

function ReviewForm({ project, gateNumber: gate, onClose, onCancel = onClose, onDirtyChange }: Omit<Props, 'projectId'> & { project: PrismProject }) {
  const recordGateDecision = useStore((s) => s.recordGateDecision);
  const allReviews = useStore((s) => s.gateReviews);
  const gateTemplates = useStore((s) => s.portfolioSettings.gateTemplates);
  const today = todayIso();
  const [initial] = useState(() => newReviewDraft(project, gate, today));
  const [draft, setDraft] = useState(initial);
  const set = (patch: Partial<ReviewDraft>) => setDraft((previous) => ({ ...previous, ...patch }));
  const form = useRef<HTMLFormElement>(null);

  const dirty = isDraftChanged(draft, initial);
  // A layout effect, so the dialog knows before the next key: Escape right after typing still asks.
  useLayoutEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  // The conditions open when the form opened stay listed once met, so no row moves under a double-click.
  const [carriedIds] = useState(
    () => new Set(heldConditions(allReviews, project, today).flatMap(({ condition, status }) => (status === 'met' ? [] : [condition.id]))),
  );
  const carried = projectConditions(allReviews, project.id)
    .filter(({ condition }) => carriedIds.has(condition.id))
    .map((entry) => ({ ...entry, status: conditionStatus(entry.condition, project, today) }));

  const { processVariant } = project;
  const context: ReviewContext = {
    project,
    gate,
    criteria: gateCriteria(processVariant, gate, gateTemplates),
    carried,
    linkOptions: conditionLinkOptions(project),
  };
  const { criteria, linkOptions } = context;
  const addTyped = () => setDraft((previous) => withTypedEntries(previous, linkOptions, newId));

  // The fields the last try found wrong keep their message until they are right; a field the next
  // choice reveals says nothing until it is tried.
  const [tried, setTried] = useState<readonly ReviewField[] | null>(null);
  const found = reviewErrors(draft, context);
  const errors = tried === null ? NO_ERRORS : new Map([...found].filter(([field]) => tried.includes(field)));
  useEffect(() => {
    if (tried?.length) focusFirstError(form.current);
  }, [tried]);

  const [recorded, setRecorded] = useState(false);
  const record = (event: FormEvent) => {
    event.preventDefault();
    const { decision } = draft;
    if (found.size > 0 || decision === null) {
      setTried([...found.keys()]);
      return;
    }
    setRecorded(true);
    const review = recordGateDecision(reviewDecision(draft, decision, context, newId));
    if (review?.after) {
      const message = `Gate ${review.gateNumber}: ${GATE_REVIEW_DECISION_META[decision].label}. ${decisionEffect(decision, review.after, processVariant)}`;
      toast.success(message, {
        id: review.id,
        // Long enough to reach for it while the meeting reads the decision back.
        duration: 10_000,
        action: (
          <Button asChild size="sm" className="ml-auto h-7 px-2 text-xs">
            <Link href={reviewSheetPath(project.id, review.id)} onClick={() => toast.dismiss(review.id)}>
              Print
            </Link>
          </Button>
        ),
      });
    } else {
      toast.error('This project takes no gate review now.');
    }
    onClose?.();
  };

  const { decision } = draft;
  const passes = decision !== null && isGoDecision(decision);
  const conditional = decision === 'conditional-go';
  const supplyItems = supplyCheckItems(gate, processVariant);
  const ecoItems = ecoCheckItems(processVariant, gate);
  const missing = openRequired(draft.deliverables);
  const signedOff = draft.attendees.filter((a) => a.signedOff).length;
  /** What ties a field to its error. */
  const invalid = (field: ReviewField) =>
    errors.has(field) ? ({ 'aria-invalid': true, 'aria-describedby': `${field}-error` } as const) : {};

  return (
    <form ref={form} onSubmit={record} noValidate className="flex min-h-0 flex-1 flex-col" aria-label={`Gate ${gate} review form`}>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6 pt-1">
        <div className="grid items-start gap-x-8 gap-y-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <GateFacts project={project} gate={gate} />
            <GateCriteriaFields
              criteria={criteria}
              answers={draft}
              required={passes}
              error={errors.get('must-meet')}
              onMustMeet={(mustMeet) => setDraft((previous) => withMustMeets(previous, criteria, mustMeet))}
              onShouldMeet={(shouldMeet) => set({ shouldMeet })}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <DecisionField
              value={decision}
              onChange={(next) => set({ decision: next })}
              goBlocked={goBlockedBy(mustMeetGaps(criteria, draft.mustMeet).notMet)}
              error={errors.get('decision')}
            />

            {decision === 'recycle' && (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="return-stage">
                  Return to stage <RequiredMark />
                </Label>
                <Select value={draft.returnStage} onValueChange={(stage) => set({ returnStage: stage as StageGateStage })}>
                  <SelectTrigger id="return-stage" className="w-56" aria-required>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {recycleStages(project).map((stage) => (
                      <SelectItem key={stage} value={stage}>
                        {getStageLabel(stage, processVariant)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rationale">
                Rationale <RequiredMark />
              </Label>
              <Textarea
                id="rationale"
                rows={3}
                placeholder="Explain the basis for this gate decision (min 20 characters)..."
                value={draft.rationale}
                onChange={(event) => set({ rationale: event.target.value })}
                aria-required
                {...invalid('rationale')}
              />
              {errors.has('rationale') && <FieldError id="rationale-error">{errors.get('rationale')}</FieldError>}
            </div>

            {passes && carried.length > 0 && (
              <OpenConditions
                carried={carried}
                project={project}
                restatedIds={new Set(conditional ? draft.conditions.map((c) => c.id) : [])}
                canRestate={conditional}
                onRestate={(condition) => set({ conditionDraft: restatedDraft(condition, linkOptions) })}
                error={errors.get('carried')}
              />
            )}

            {conditional && (
              <ConditionsEditor
                project={project}
                draft={draft.conditionDraft}
                onDraftChange={(conditionDraft) => set({ conditionDraft })}
                linkOptions={linkOptions}
                conditions={draft.conditions}
                onAdd={addTyped}
                onRemove={(id) => set({ conditions: draft.conditions.filter((c) => c.id !== id) })}
                errors={errors}
              />
            )}

            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {asksNextGateDate(processVariant, gate, decision) && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="next-gate-date">
                    Next gate date <RequiredMark />
                  </Label>
                  <Input
                    id="next-gate-date"
                    type="date"
                    className="w-44"
                    value={draft.nextGateDate}
                    onChange={(event) => set({ nextGateDate: event.target.value })}
                    aria-required
                    {...invalid('next-gate-date')}
                  />
                  {errors.has('next-gate-date') && <FieldError id="next-gate-date-error">{errors.get('next-gate-date')}</FieldError>}
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="review-date">
                  Review Date <RequiredMark />
                </Label>
                <Input
                  id="review-date"
                  type="date"
                  className="w-44"
                  value={draft.reviewDate}
                  onChange={(event) => set({ reviewDate: event.target.value })}
                  aria-required
                  {...invalid('review-date')}
                />
                {errors.has('review-date') && <FieldError id="review-date-error">{errors.get('review-date')}</FieldError>}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Disclosure
            title="Deliverables"
            status={`${draft.deliverables.filter((d) => d.complete).length} of ${draft.deliverables.length} complete`}
          >
            <DeliverablesEditor
              deliverables={draft.deliverables}
              draft={draft.deliverableDraft}
              onChange={(deliverables) => set({ deliverables })}
              onDraftChange={(deliverableDraft) => set({ deliverableDraft })}
              onAdd={addTyped}
            />
          </Disclosure>

          {supplyItems.length > 0 && (
            <Disclosure title="Supply and Vulnerability" status={answeredCount(supplyItems, draft.supply)}>
              <ChecklistFieldset
                label="Supply and Vulnerability"
                idPrefix="supply"
                items={supplyItems}
                value={draft.supply}
                onChange={(supply) => set({ supply })}
              />
            </Disclosure>
          )}

          {ecoItems.length > 0 && (
            <Disclosure title="Eco-design" status={answeredCount(ecoItems, draft.eco)}>
              <ChecklistFieldset label="Eco-design" idPrefix="eco" items={ecoItems} value={draft.eco} onChange={(eco) => set({ eco })}>
                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto] sm:items-center">
                  <Label htmlFor="lca-status" className="text-sm font-normal">
                    LCA status
                  </Label>
                  {/* "Not set", as the project page says, until a status is chosen; for a project with
                      none it can be chosen again to leave the status unset. */}
                  <Select value={draft.lcaStatus ?? ''} onValueChange={(value) => set({ lcaStatus: LcaStatusSchema.safeParse(value).data ?? null })}>
                    <SelectTrigger id="lca-status" className="h-8 w-56 text-xs">
                      <SelectValue placeholder="Not set" />
                    </SelectTrigger>
                    <SelectContent>
                      {project.lcaStatus === undefined && <SelectItem value="unset">Not set</SelectItem>}
                      {LcaStatusSchema.options.map((status) => (
                        <SelectItem key={status} value={status}>
                          {LCA_STATUS_LABELS[status]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </ChecklistFieldset>
            </Disclosure>
          )}

          <Disclosure
            title="Attendees and Sign-Off"
            status={
              draft.attendees.length === 0
                ? 'None'
                : `${draft.attendees.length} ${draft.attendees.length === 1 ? 'attendee' : 'attendees'}, ${signedOff} signed off`
            }
          >
            <AttendeesEditor
              attendees={draft.attendees}
              draft={draft.attendeeDraft}
              errors={errors}
              onChange={(attendees) => set({ attendees })}
              onDraftChange={(attendeeDraft) => set({ attendeeDraft })}
              onAdd={addTyped}
            />
          </Disclosure>

          <Disclosure title="Meeting Minutes" status={draft.minutes.trim() ? 'Written' : 'Empty'}>
            <Textarea
              aria-label="Meeting Minutes"
              rows={4}
              placeholder="Key discussion points and action items..."
              value={draft.minutes}
              onChange={(event) => set({ minutes: event.target.value })}
            />
          </Disclosure>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t px-6 py-3">
        {missing.length > 0 && (
          <p className="flex min-w-0 flex-1 basis-80 items-start gap-1.5 text-xs text-warning">
            <STATUS_TONE.warning.Icon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Required deliverables open: {missing.join(', ')}.</span>
          </p>
        )}
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={recorded}>
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            Record Review
          </Button>
        </div>
      </div>
    </form>
  );
}
