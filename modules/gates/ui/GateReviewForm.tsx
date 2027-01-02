'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { CheckSquare } from 'lucide-react';
import { useStore } from '@/composition/store';
import { recycleStages, reviewGate } from '@/modules/gates/model/decision-outcome';
import { conditionStatus, heldConditions, projectConditions } from '@/modules/gates/model/gate-conditions';
import { gateCriteria, goBlockedBy, mustMeetGaps } from '@/modules/gates/model/gate-criteria';
import { measuredAnswers } from '@/modules/gates/model/gate-numbers';
import { byRecorded, gateHoldReview, isGoDecision } from '@/modules/gates/model/gate-review';
import {
  asksNextGateDate,
  conditionLinkOptions,
  decisionEffect,
  isDraftChanged,
  newReviewDraft,
  openRequired,
  reopenedDraft,
  restatedDraft,
  reviewDecision,
  reviewErrors,
  withMustMeets,
  withTypedEntries,
  type ReviewContext,
  type ReviewDraft,
  type ReviewField,
} from '@/modules/gates/model/review-draft';
import { DELIVERABLE_STATUS_LABELS, deliverablesForStage, getStageLabel, type PrismProject, type StageGateStage } from '@/modules/projects/model';
import { KillReasonField } from '@/modules/projects/ui/KillReasonField';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { useUnloadWarning } from '@/shared/hooks/use-unload-warning';
import { todayIso } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { ConditionsEditor } from './ConditionsEditor';
import { DecisionField } from './DecisionField';
import { focusFirstError } from './focus-first-error';
import { GateCriteriaFields } from './GateCriteriaFields';
import { GateFacts } from './GateFacts';
import { HoldOwner } from './HoldOwner';
import { GATE_REVIEW_DECISION_META, handoffText, reviewSheetPath } from './gate-review-meta';
import { keepDraft, keptDraft } from './kept-draft';
import { OpenConditions } from './OpenConditions';
import { ReviewLists } from './ReviewLists';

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

/** A required field with its mark and, under it, its error. */
function RequiredField({ id, label, error, children }: { id: string; label: string; error?: string | undefined; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label} <RequiredMark />
      </Label>
      {children}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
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
  const { processVariant } = project;
  const criteria = gateCriteria(processVariant, gate, gateTemplates);
  // Measured once, as the form opens: the meeting decides on the numbers it saw.
  const [measured] = useState(() => measuredAnswers(project, gate, criteria));
  const [initial] = useState(() => newReviewDraft(project, gate, today, measured));
  // A second person at the meeting, or another tab, may decide first. Recorded now, this one would
  // carry this gate's answers to the next.
  const latest = allReviews.filter((review) => review.projectId === project.id).toSorted(byRecorded).at(-1);
  const held = gateHoldReview(project, allReviews);
  const [latestAtOpen] = useState(latest);
  const after = latestAtOpen?.id ?? null;
  const member = useStore((s) => s.viewer?.id ?? null);
  const [draft, setDraft] = useState(() => {
    const kept = keptDraft({ projectId: project.id, member }, gate, after);
    return kept ? reopenedDraft(kept.draft, kept.opened, initial, criteria, measured) : initial;
  });
  const set = (patch: Partial<ReviewDraft>) => setDraft((previous) => ({ ...previous, ...patch }));
  const form = useRef<HTMLFormElement>(null);

  const dirty = isDraftChanged(draft, initial);
  // A layout effect, so the dialog knows before the next key: Escape right after typing still asks.
  useLayoutEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  useUnloadWarning(dirty);
  // Kept as it is typed, so a crash, or filling it in before the meeting, loses nothing.
  useEffect(
    () => keepDraft({ projectId: project.id, member }, dirty ? { gate, after, opened: initial, draft } : null),
    [project.id, member, gate, after, initial, draft, dirty],
  );

  // The conditions open when the form opened stay listed once met, so no row moves under a double-click.
  const [carriedIds] = useState(
    () => new Set(heldConditions(allReviews, project, today).flatMap(({ condition, status }) => (status === 'met' ? [] : [condition.id]))),
  );
  const carried = projectConditions(allReviews, project.id)
    .filter(({ condition }) => carriedIds.has(condition.id))
    .map((entry) => ({ ...entry, status: conditionStatus(entry.condition, project, today) }));

  const context: ReviewContext = { project, gate, criteria, carried, linkOptions: conditionLinkOptions(project) };
  const { linkOptions } = context;
  const addTyped = () => setDraft((previous) => withTypedEntries(previous, linkOptions, newId));

  // The fields the last try found wrong keep their message until they are right; a field the next
  // choice reveals says nothing until it is tried.
  const [tried, setTried] = useState<readonly ReviewField[] | null>(null);
  const found = reviewErrors(draft, context);
  const errors = tried === null ? NO_ERRORS : new Map([...found].filter(([field]) => tried.includes(field)));
  useEffect(() => {
    if (tried?.length) focusFirstError(form.current);
  }, [tried]);

  // From the click until the decision is stored or refused: one review per click.
  const [recording, setRecording] = useState(false);
  const decidedMeanwhile = latest && latest.id !== latestAtOpen?.id ? latest : undefined;
  const overtaken = !recording && (decidedMeanwhile !== undefined || reviewGate(project) !== gate);
  const record = (event: FormEvent) => {
    event.preventDefault();
    if (recording || overtaken) return;
    const { decision } = draft;
    if (found.size > 0 || decision === null) {
      setTried([...found.keys()]);
      return;
    }
    setRecording(true);
    const review = recordGateDecision(reviewDecision(draft, decision, context, newId), (saved) => {
      // A refused decision has said why; the form keeps it.
      if (!saved || !review?.after) {
        setRecording(false);
        return;
      }
      keepDraft({ projectId: project.id, member }, null);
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
      onClose?.();
    });
    if (!review) {
      toast.error('This project takes no gate review now.');
      setRecording(false);
    }
  };

  const { decision } = draft;
  const passes = decision !== null && isGoDecision(decision);
  const conditional = decision === 'conditional-go';
  const missing = openRequired(draft.deliverables);
  /** What marks a field required and ties it to its error. */
  const required = (field: ReviewField) => ({
    id: field,
    'aria-required': true,
    ...(errors.has(field) ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` } : {}),
  });

  return (
    <form ref={form} onSubmit={record} noValidate className="flex min-h-0 flex-1 flex-col" aria-label={`Gate ${gate} review form`}>
      {/* relative: a checkbox's hidden input is placed absolutely, and would scroll the dialog around this area. */}
      <div className="relative flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 pb-6 pt-1">
        <div className="grid items-start gap-x-8 gap-y-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <GateFacts project={project} gate={gate} />
            {(() => {
              const stageDeliverables = deliverablesForStage(project.deliverables, project.stage);
              if (stageDeliverables.length === 0) return null;
              return (
                <div className="flex flex-col gap-1.5 rounded-md border p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Deliverables</p>
                  <ul className="flex flex-col gap-1 text-sm">
                    {stageDeliverables.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2">
                        <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">
                          {item.title}
                        </a>
                        <span className="text-xs text-muted-foreground">{DELIVERABLE_STATUS_LABELS[item.status]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
            <GateCriteriaFields
              criteria={criteria}
              answers={draft}
              measured={measured}
              required={passes}
              error={errors.get('must-meet')}
              onMustMeet={(mustMeet) => setDraft((previous) => withMustMeets(previous, criteria, mustMeet))}
              onShouldMeet={(shouldMeet) => set({ shouldMeet })}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {held && (
              <div className="space-y-1 rounded-md border p-3 text-sm wrap-anywhere">
                <p className="font-medium">Current Hold</p>
                <p>{held.rationale}</p>
                <p>{handoffText(held)}</p>
                <p>Explain the outcome in Rationale. To resume without advancing, choose Recycle and keep {getStageLabel(project.stage, processVariant)}.</p>
              </div>
            )}
            <DecisionField
              value={decision}
              onChange={(next) => set({ decision: next })}
              goBlocked={goBlockedBy(mustMeetGaps(criteria, draft.mustMeet).notMet)}
              error={errors.get('decision')}
            />

            {decision === 'kill' && (
              <KillReasonField value={draft.killReason} onChange={(killReason) => set({ killReason })} required error={errors.get('kill-reason')} />
            )}

            {decision === 'recycle' && (
              <RequiredField id="return-stage" label="Return to stage">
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
              </RequiredField>
            )}

            <RequiredField id="rationale" label="Rationale" error={errors.get('rationale')}>
              <Textarea
                {...required('rationale')}
                rows={3}
                placeholder="Explain the basis for this gate decision (min 20 characters)..."
                value={draft.rationale}
                onChange={(event) => set({ rationale: event.target.value })}
              />
            </RequiredField>

            {decision === 'hold' && (
              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="mb-2 text-sm font-medium">Hold follow-up</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <RequiredField id="hold-owner" label="Hold owner" error={errors.get('hold-owner')}>
                    <Input {...required('hold-owner')} value={draft.hold.owner}
                      onChange={(event) => set({ hold: { owner: event.target.value, reviewBy: draft.hold.reviewBy, reopenWhen: draft.hold.reopenWhen } })} />
                    <HoldOwner hold={draft.hold} onChange={(hold) => set({ hold })} />
                  </RequiredField>
                  <RequiredField id="hold-review-by" label="Review by" error={errors.get('hold-review-by')}>
                    <Input {...required('hold-review-by')} type="date" min={draft.reviewDate} value={draft.hold.reviewBy}
                      onChange={(event) => set({ hold: { ...draft.hold, reviewBy: event.target.value } })} />
                  </RequiredField>
                </div>
                <RequiredField id="hold-reopen-when" label="Reopen when" error={errors.get('hold-reopen-when')}>
                  <Textarea {...required('hold-reopen-when')} rows={2} placeholder="What evidence would allow the work to resume?"
                    value={draft.hold.reopenWhen} onChange={(event) => set({ hold: { ...draft.hold, reopenWhen: event.target.value } })} />
                </RequiredField>
              </fieldset>
            )}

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
                <RequiredField id="next-gate-date" label="Next gate date" error={errors.get('next-gate-date')}>
                  <Input
                    {...required('next-gate-date')}
                    type="date"
                    className="w-44"
                    value={draft.nextGateDate}
                    onChange={(event) => set({ nextGateDate: event.target.value })}
                  />
                </RequiredField>
              )}
              <RequiredField id="review-date" label="Review Date" error={errors.get('review-date')}>
                <Input
                  {...required('review-date')}
                  type="date"
                  className="w-44"
                  value={draft.reviewDate}
                  onChange={(event) => set({ reviewDate: event.target.value })}
                />
              </RequiredField>
            </div>
          </div>
        </div>

        <ReviewLists project={project} gate={gate} draft={draft} errors={errors} onChange={set} onAdd={addTyped} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t px-6 py-3">
        {overtaken && (
          <p role="alert" className="flex min-w-0 flex-1 basis-80 items-start gap-1.5 text-sm text-destructive">
            <STATUS_TONE.danger.Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {decidedMeanwhile
                ? `Gate ${decidedMeanwhile.gateNumber} was decided while this form was open: ${GATE_REVIEW_DECISION_META[decidedMeanwhile.decision].label}${decidedMeanwhile.recordedBy ? `, by ${decidedMeanwhile.recordedBy}` : ''}. This review cannot be recorded.`
                : `The project is no longer at Gate ${gate}, so this review cannot be recorded.`}
            </span>
          </p>
        )}
        {!overtaken && missing.length > 0 && (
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
          <Button type="submit" disabled={recording || overtaken}>
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            Record Review
          </Button>
        </div>
      </div>
    </form>
  );
}
