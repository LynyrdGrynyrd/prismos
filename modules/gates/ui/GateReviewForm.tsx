'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { toast } from 'sonner';
import { AlertTriangle, Plus, CheckSquare, Check, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { useStore } from '@/composition/store';
import { recycleStages } from '@/modules/gates/model/decision-outcome';
import { conditionStatus, linkedCustomer, projectConditions } from '@/modules/gates/model/gate-conditions';
import { DEFAULT_GATE_DELIVERABLES, isGoDecision } from '@/modules/gates/model/gate-review';
import type { GateCondition, GateReviewDecision, GateDeliverable, GateReviewAttendee } from '@/modules/gates/model/gate-review';
import { gatesFor, getStageLabel, isProductProject, LCA_STATUS_LABELS, LcaStatusSchema, QualificationStageSchema, qualificationStepStatus } from '@/modules/projects/model';
import type { LcaStatus, PrismProjectStatus, StageGateStage } from '@/modules/projects/model';
import { labelize, todayIso } from '@/shared/lib/format-utils';
import { radioArrowIndex } from '@/shared/lib/radio-arrow';
import { FIELD_LABELS, getCanvasCompletionStatus, hasBriefRequirements } from '@/modules/prism/model';
import { GATE_REVIEW_DECISION_META, GATE_REVIEW_DECISION_ORDER } from './gate-review-meta';
import { ConditionStatusLabel, ConditionText } from './GateConditions';
import { ChecklistFieldset, checklistEntries, type ChecklistDraft } from './Checklist';
import { gateNumbers } from './gate-numbers';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import { supplyCheckItems } from '@/modules/gates/model/supply-check';
import { ecoCheckItems } from '@/modules/gates/model/eco-design';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';

interface Props {
  projectId: string;
  gateNumber: number;
  onClose?: () => void;
  /** Cancel; closes like a recorded review when left out. */
  onCancel?: () => void;
  /** Whether anything entered would be lost on closing. */
  onDirtyChange?: (dirty: boolean) => void;
}

interface FormValues {
  reviewDate: string;
  decision: GateReviewDecision;
  rationale: string;
  minutesSummary: string;
  nextGateDate: string;
  returnStage: StageGateStage;
}

/** The "Met when" choice for a condition no customer stage meets. */
const MARKED_MET = 'marked-met';

/** A checklist with nothing answered yet. */
const NO_ANSWERS: ChecklistDraft = {};

/** What the decision toast says of a project the decision stopped; any other is now in a stage. */
const STOPPED_EFFECT: Partial<Record<PrismProjectStatus, string>> = {
  killed: 'Project killed.',
  'on-hold': 'Project on hold.',
  completed: 'Project complete.',
};

function buildInitialDeliverables(gateNumber: number): GateDeliverable[] {
  const gate = gateNumber as 1 | 2 | 3 | 4 | 5;
  const labels = DEFAULT_GATE_DELIVERABLES[gate] ?? [];
  return labels.map((label, i) => ({
    id: `d-${i}`,
    label,
    required: true,
    complete: false,
  }));
}

export function GateReviewForm({ projectId, gateNumber, onClose, onCancel = onClose, onDirtyChange }: Props) {
  const recordGateDecision = useStore((s) => s.recordGateDecision);
  const markGateConditionMet = useStore((s) => s.markGateConditionMet);
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const allReviews = useStore((s) => s.gateReviews);

  const gate = Math.max(1, Math.min(5, gateNumber)) as 1 | 2 | 3 | 4 | 5;

  const canvasStatus = useMemo(
    () => (project ? getCanvasCompletionStatus(project, gate) : null),
    [project, gate],
  );
  const showCanvasWarning = canvasStatus !== null && hasBriefRequirements(canvasStatus) && !canvasStatus.complete;
  const [initialDeliverables] = useState(() => buildInitialDeliverables(gate));
  const [deliverables, setDeliverables] = useState<GateDeliverable[]>(initialDeliverables);
  const [customLabel, setCustomLabel] = useState('');
  const [attendees, setAttendees] = useState<GateReviewAttendee[]>([]);
  const [attendeeName, setAttendeeName] = useState('');
  const [attendeeRole, setAttendeeRole] = useState('');
  // A Conditional Go's conditions, and the one being written (restating keeps an earlier condition's id).
  const [conditions, setConditions] = useState<GateCondition[]>([]);
  const [conditionText, setConditionText] = useState('');
  const [conditionOwner, setConditionOwner] = useState('');
  const [conditionDue, setConditionDue] = useState('');
  const [conditionLink, setConditionLink] = useState(MARKED_MET);
  const [restatingId, setRestatingId] = useState<string | null>(null);
  // Supply and vulnerability answers, at Gates 2, 3 and 4 (G-12).
  const supplyItems = supplyCheckItems(gate, project?.processVariant ?? 'full');
  const [supplyDraft, setSupplyDraft] = useState(NO_ANSWERS);
  // Eco-design answers for the stage just finished, and the project's LCA status (G-13).
  const ecoItems = ecoCheckItems(project?.processVariant ?? 'full', gate);
  const [ecoDraft, setEcoDraft] = useState(NO_ANSWERS);
  const [lcaStatus, setLcaStatus] = useState<LcaStatus | undefined>(project?.lcaStatus);
  const decisionButtons = useRef<Partial<Record<GateReviewDecision, HTMLButtonElement | null>>>({});
  const conditionField = useRef<HTMLInputElement>(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, dirtyFields, isSubmitSuccessful },
  } = useForm<FormValues>({
    // No decision is preselected: the reviewer picks one.
    defaultValues: {
      reviewDate: todayIso(),
      rationale: '',
      minutesSummary: '',
      nextGateDate: '',
      ...(project ? { returnStage: project.stage } : {}),
    },
  });

  // Anything entered or changed, in the fields, the lists or the half-typed rows (B-18). The fields
  // count one by one: isDirty compares the whole form, and stays set once the decision has a key.
  const dirty =
    Object.keys(dirtyFields).length > 0 ||
    deliverables !== initialDeliverables ||
    customLabel !== '' ||
    attendees.length > 0 ||
    attendeeName !== '' ||
    attendeeRole !== '' ||
    conditions.length > 0 ||
    conditionText !== '' ||
    conditionOwner !== '' ||
    conditionDue !== '' ||
    conditionLink !== MARKED_MET ||
    supplyDraft !== NO_ANSWERS ||
    ecoDraft !== NO_ANSWERS ||
    lcaStatus !== project?.lcaStatus;
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const selectedDecision = useWatch({ control, name: 'decision' });
  // useWatch types the decision as set; it is undefined until the reviewer picks one.
  const passesGate = selectedDecision !== undefined && isGoDecision(selectedDecision);
  const isConditional = selectedDecision === 'conditional-go';
  // A Go agrees the date of the next gate, when the process has one.
  const asksNextGateDate = passesGate && !!project && gatesFor(project.processVariant).some((g) => g > gate);

  // Conditions set at earlier gates and open when the form opened: a Go has each marked met or
  // restated (G-10). They stay listed once met, so no row moves under a double-click.
  const today = todayIso();
  const [carriedIds] = useState(
    () =>
      new Set(
        project
          ? projectConditions(allReviews, projectId)
              .filter(({ condition }) => conditionStatus(condition, project, today) !== 'met')
              .map(({ condition }) => condition.id)
          : [],
      ),
  );
  const carried = projectConditions(allReviews, projectId)
    .filter(({ condition }) => carriedIds.has(condition.id))
    .map((entry) => ({ ...entry, status: project ? conditionStatus(entry.condition, project, today) : ('open' as const) }));
  const restated = (id: string) => isConditional && conditions.some((c) => c.id === id);

  // A condition can wait on a customer reaching a qualification stage it has not reached yet.
  const linkOptions = (project?.customerQualifications ?? []).flatMap((q) =>
    QualificationStageSchema.options
      .filter((stage) => qualificationStepStatus(q, stage) !== 'reached')
      .map((stage) => ({
        value: `${q.id}|${stage}`,
        label: `${q.customer} reaches ${labelize(stage)}`,
        link: { customerQualificationId: q.id, stage },
      })),
  );

  const addCondition = () => {
    const text = conditionText.trim();
    const owner = conditionOwner.trim();
    if (!text || !owner || !conditionDue) return;
    const link = linkOptions.find((o) => o.value === conditionLink)?.link;
    setConditions((prev) => [
      ...prev,
      {
        id: restatingId ?? `cond-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        owner,
        dueDate: conditionDue,
        ...(link ? { qualificationLink: link } : {}),
      },
    ]);
    setConditionText('');
    setConditionOwner('');
    setConditionDue('');
    setConditionLink(MARKED_MET);
    setRestatingId(null);
    // Add condition disables as the fields clear: focus the first field for the next one.
    conditionField.current?.focus();
    // A condition answers "add at least one"; a restated one may settle the open conditions.
    clearErrors('root.conditions');
    clearErrors('root.carried');
  };

  const restate = (condition: GateCondition) => {
    const link = condition.qualificationLink;
    const value = link ? `${link.customerQualificationId}|${link.stage}` : MARKED_MET;
    setConditionText(condition.text);
    setConditionOwner(condition.owner);
    setConditionDue('');
    // The customer may be gone since: the link then has no option to show.
    setConditionLink(linkOptions.some((o) => o.value === value) ? value : MARKED_MET);
    setRestatingId(condition.id);
  };

  const toggleDeliverable = (id: string) => {
    setDeliverables((prev) =>
      prev.map((d) => (d.id === id ? { ...d, complete: !d.complete } : d)),
    );
  };

  const addCustomDeliverable = () => {
    const label = customLabel.trim();
    if (!label) return;
    setDeliverables((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        label,
        required: false,
        complete: false,
      },
    ]);
    setCustomLabel('');
  };

  const addAttendee = () => {
    const name = attendeeName.trim();
    const role = attendeeRole.trim();
    if (!name || !role) return;
    setAttendees((prev) => [
      ...prev,
      { id: `att-${Date.now()}`, name, role, signedOff: false },
    ]);
    setAttendeeName('');
    setAttendeeRole('');
  };

  const toggleSignOff = (id: string) => {
    setAttendees((prev) =>
      prev.map((a) => (a.id === id ? { ...a, signedOff: !a.signedOff } : a)),
    );
  };

  const removeAttendee = (id: string) => {
    setAttendees((prev) => prev.filter((a) => a.id !== id));
  };

  const onSubmit = handleSubmit((values) => {
    const conditional = values.decision === 'conditional-go';
    if (conditional && conditions.length === 0) {
      setError('root.conditions', { message: 'Add at least one condition' });
      return;
    }
    if (isGoDecision(values.decision) && carried.some(({ condition, status }) => status !== 'met' && !restated(condition.id))) {
      setError('root.carried', { message: 'Mark each open condition met, or restate it under a Conditional Go' });
      return;
    }
    const supplyCheck = checklistEntries(supplyItems, supplyDraft);
    const ecoCheck = checklistEntries(ecoItems, ecoDraft);
    const review = recordGateDecision({
      projectId,
      reviewDate: values.reviewDate,
      attendees,
      deliverables,
      mustMeet: [],
      shouldMeet: [],
      decision: values.decision,
      rationale: values.rationale,
      ...(values.minutesSummary ? { minutesSummary: values.minutesSummary } : {}),
      ...(asksNextGateDate ? { nextGateDate: values.nextGateDate } : {}),
      ...(values.decision === 'recycle' ? { returnStage: values.returnStage } : {}),
      ...(conditional ? { conditions } : {}),
      ...(supplyCheck.length > 0 ? { supplyCheck } : {}),
      ...(ecoCheck.length > 0 ? { ecoCheck } : {}),
      ...(lcaStatus !== undefined && lcaStatus !== project?.lcaStatus ? { lcaStatus } : {}),
    });
    if (!review?.after) {
      toast.error('This project takes no gate review now.');
    } else {
      const { status, stage } = review.after;
      const effect =
        STOPPED_EFFECT[status] ??
        `${values.decision === 'recycle' ? 'Back to' : 'Now in'} ${getStageLabel(stage, project?.processVariant)}.`;
      toast.success(`Gate ${review.gateNumber}: ${GATE_REVIEW_DECISION_META[values.decision].label}. ${effect}`);
    }
    onClose?.();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" aria-label={`Gate ${gate} review form`}>
      {/* The project's numbers at this gate, in view while the decision is made (UX review, 2026-12-15). */}
      {project && (
        <section aria-labelledby="gate-numbers-label" className="rounded-md border bg-muted/40 p-3">
          <p id="gate-numbers-label" className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            At Gate {gate}
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            {gateNumbers(project, gate).map(({ term, value }) => (
              <div key={term}>
                <dt className="text-xs text-muted-foreground">{term}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {isProductProject(project) && <p className="mt-2 text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>}
        </section>
      )}

      {showCanvasWarning && canvasStatus && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning"
        >
          <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Project brief incomplete for Gate {gate}.</p>
            <p className="mt-0.5 text-xs text-warning">
              Missing: {canvasStatus.missing.map((f) => FIELD_LABELS[f.key]).join(', ')}.
            </p>
          </div>
        </div>
      )}

      {/* 1. Date */}
      <div className="space-y-1.5">
        <Label htmlFor="review-date">Review Date</Label>
        <Input
          id="review-date"
          type="date"
          className="w-44"
          {...register('reviewDate', { required: 'Date is required' })}
          aria-invalid={errors.reviewDate ? true : undefined}
          aria-describedby={errors.reviewDate ? 'review-date-error' : undefined}
        />
        {errors.reviewDate && (
          <FieldError id="review-date-error">{errors.reviewDate.message}</FieldError>
        )}
      </div>

      {/* 2. Decision */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Decision</legend>
        {/* Above the buttons: as the last child it would leave a space-y gap below the group. */}
        {selectedDecision && (
          <p className="sr-only">Selected: {GATE_REVIEW_DECISION_META[selectedDecision].label}</p>
        )}
        <Controller
          name="decision"
          control={control}
          rules={{ required: 'Choose a decision' }}
          render={({ field }) => (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Gate decision">
              {GATE_REVIEW_DECISION_ORDER.map((value, index) => {
                const meta = GATE_REVIEW_DECISION_META[value];
                const isSelected = field.value === value;
                return (
                  <button
                    key={value}
                    ref={(button) => {
                      decisionButtons.current[value] = button;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    // One tab stop: the chosen decision, or the first before one is chosen.
                    tabIndex={(field.value ? isSelected : index === 0) ? 0 : -1}
                    onClick={() => field.onChange(value)}
                    onKeyDown={(event) => {
                      const to = radioArrowIndex(event.key, index, GATE_REVIEW_DECISION_ORDER.length);
                      if (to === null) return;
                      event.preventDefault();
                      const next = GATE_REVIEW_DECISION_ORDER[to]!;
                      field.onChange(next);
                      decisionButtons.current[next]?.focus();
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border-2 px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? meta.buttonClass
                        : 'border-border bg-background text-muted-foreground hover:border-muted-foreground'
                    }`}
                  >
                    {meta.icon()}
                    {meta.label}
                  </button>
                );
              })}
            </div>
          )}
        />
        {errors.decision && (
          <FieldError>{errors.decision.message}</FieldError>
        )}
      </fieldset>

      {asksNextGateDate && (
        <div className="space-y-1.5">
          <Label htmlFor="next-gate-date">Next gate date</Label>
          <Input
            id="next-gate-date"
            type="date"
            className="w-44"
            {...register('nextGateDate', {
              validate: (value, { decision }) => !isGoDecision(decision) || value !== '' || 'Next gate date is required',
            })}
          />
          {errors.nextGateDate && (
            <FieldError>{errors.nextGateDate.message}</FieldError>
          )}
        </div>
      )}

      {passesGate && project && carried.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Open Conditions</legend>
          <ul aria-label="Open conditions" className="flex flex-col gap-1.5">
            {carried.map(({ condition, review, status }) => {
              const isRestated = status !== 'met' && restated(condition.id);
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
                      onClick={() => {
                        markGateConditionMet(review.id, condition.id);
                        clearErrors('root.carried');
                      }}
                    >
                      Mark met
                    </Button>
                  )}
                  {stillOpen && isConditional && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-xs"
                      aria-label={`Restate: ${condition.text}`}
                      onClick={() => restate(condition)}
                    >
                      Restate
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {errors.root?.['carried'] && (
            <FieldError>{errors.root['carried'].message}</FieldError>
          )}
        </fieldset>
      )}

      {isConditional && project && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-medium">Conditions</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor="condition-text" className="text-xs">Condition</Label>
              <Input
                ref={conditionField}
                id="condition-text"
                value={conditionText}
                onChange={(e) => setConditionText(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="condition-owner" className="text-xs">Owner</Label>
              <Input
                id="condition-owner"
                value={conditionOwner}
                onChange={(e) => setConditionOwner(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="condition-due" className="text-xs">Due date</Label>
              <Input
                id="condition-due"
                type="date"
                value={conditionDue}
                onChange={(e) => setConditionDue(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            {linkOptions.length > 0 && (
              <div className="flex flex-col gap-1 sm:col-span-2">
                <Label htmlFor="condition-link" className="text-xs">Met when</Label>
                <Select value={conditionLink} onValueChange={setConditionLink}>
                  <SelectTrigger id="condition-link" className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={MARKED_MET}>Marked met</SelectItem>
                    {linkOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={addCondition}
            disabled={!conditionText.trim() || !conditionOwner.trim() || !conditionDue}
          >
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Add condition
          </Button>
          {/* Below the button: a new row pushes nothing under the pointer of a double-click. */}
          {conditions.length > 0 && (
            <ul aria-label="Conditions" className="flex flex-col gap-1.5">
              {conditions.map((condition) => (
                <li key={condition.id} className="flex items-center gap-2 text-sm">
                  <ConditionText condition={condition} project={project} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConditions((prev) => prev.filter((c) => c.id !== condition.id))}
                    aria-label={`Remove condition: ${condition.text}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {errors.root?.['conditions'] && (
            <FieldError>{errors.root['conditions'].message}</FieldError>
          )}
        </fieldset>
      )}

      {selectedDecision === 'recycle' && project && (
        <div className="space-y-1.5">
          <Label htmlFor="return-stage">Return to stage</Label>
          <Controller
            name="returnStage"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="return-stage" className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {recycleStages(project).map((stage) => (
                    <SelectItem key={stage} value={stage}>
                      {getStageLabel(stage, project.processVariant)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      )}

      <ChecklistFieldset legend="Supply and Vulnerability" idPrefix="supply" items={supplyItems} value={supplyDraft} onChange={setSupplyDraft} />

      <ChecklistFieldset legend="Eco-design" idPrefix="eco" items={ecoItems} value={ecoDraft} onChange={setEcoDraft}>
        <div className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:items-center">
          <Label htmlFor="lca-status" className="text-sm font-normal">
            LCA status
          </Label>
          {/* "Not set", as the project page and one-pager say, until a status is chosen; for a
              project with none it can be chosen again to leave the status unset. */}
          <Select value={lcaStatus ?? ''} onValueChange={(value) => setLcaStatus(LcaStatusSchema.safeParse(value).data)}>
            <SelectTrigger id="lca-status" className="h-8 w-56 text-xs">
              <SelectValue placeholder="Not set" />
            </SelectTrigger>
            <SelectContent>
              {project?.lcaStatus === undefined && <SelectItem value="unset">Not set</SelectItem>}
              {LcaStatusSchema.options.map((status) => (
                <SelectItem key={status} value={status}>
                  {LCA_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </ChecklistFieldset>

      {/* 3. Rationale */}
      <div className="space-y-1.5">
        <Label htmlFor="rationale">
          Rationale <RequiredMark />
        </Label>
        <Textarea
          id="rationale"
          rows={4}
          placeholder="Explain the basis for this gate decision (min 20 characters)..."
          {...register('rationale', {
            required: 'Rationale is required',
            minLength: { value: 20, message: 'Rationale must be at least 20 characters' },
          })}
          aria-describedby={errors.rationale ? 'rationale-error' : undefined}
        />
        {errors.rationale && (
          <FieldError id="rationale-error">{errors.rationale.message}</FieldError>
        )}
      </div>

      {/* 4. Attendees */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Attendees &amp; Sign-Off</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {attendees.length > 0 && (
            <ul className="space-y-2" aria-label="Gate review attendees">
              {attendees.map((att) => (
                <li
                  key={att.id}
                  className="flex items-center gap-2 rounded-md border bg-card px-3 py-2"
                >
                  <Checkbox
                    id={`att-signoff-${att.id}`}
                    checked={att.signedOff}
                    onCheckedChange={() => toggleSignOff(att.id)}
                    aria-label={`${att.name} sign-off`}
                  />
                  <Label
                    htmlFor={`att-signoff-${att.id}`}
                    className="flex-1 cursor-pointer text-sm"
                  >
                    <span className="font-medium">{att.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{att.role}</span>
                    {att.signedOff && (
                      <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-success">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Signed off
                      </span>
                    )}
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAttendee(att.id)}
                    aria-label={`Remove ${att.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[140px] flex-1">
              <Label htmlFor="attendee-name" className="text-xs">Name</Label>
              <Input
                id="attendee-name"
                value={attendeeName}
                onChange={(e) => setAttendeeName(e.target.value)}
                placeholder="e.g. A. Stakeholder"
                className="h-8 text-sm"
              />
            </div>
            <div className="min-w-[120px] flex-1">
              <Label htmlFor="attendee-role" className="text-xs">Role</Label>
              <Input
                id="attendee-role"
                value={attendeeRole}
                onChange={(e) => setAttendeeRole(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addAttendee();
                  }
                }}
                placeholder="e.g. Sponsor"
                className="h-8 text-sm"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addAttendee}
              disabled={!attendeeName.trim() || !attendeeRole.trim()}
              aria-label="Add attendee"
            >
              <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 5. Deliverables */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">Deliverables Checklist</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {deliverables.map((d) => (
            <div key={d.id} className="flex items-center gap-2">
              <Checkbox
                id={`del-${d.id}`}
                checked={d.complete}
                onCheckedChange={() => toggleDeliverable(d.id)}
                aria-label={d.label}
              />
              <Label
                htmlFor={`del-${d.id}`}
                className={`text-sm ${d.complete ? 'line-through text-muted-foreground' : ''}`}
              >
                {d.label}
                {d.required && (
                  <span className="ml-1 text-xs text-muted-foreground">(required)</span>
                )}
              </Label>
            </div>
          ))}

          {/* Add custom deliverable */}
          <div className="flex items-center gap-2 pt-1">
            <Input
              placeholder="Add custom deliverable..."
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomDeliverable();
                }
              }}
              className="h-8 text-sm"
              aria-label="Custom deliverable label"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addCustomDeliverable}
              disabled={!customLabel.trim()}
              aria-label="Add custom deliverable"
            >
              <Plus className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 6. Minutes */}
      <div className="space-y-1.5">
        <Label htmlFor="minutes-summary">Meeting Minutes (optional)</Label>
        <Textarea
          id="minutes-summary"
          rows={4}
          placeholder="Key discussion points, action items, attendees..."
          {...register('minutesSummary')}
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isSubmitSuccessful}>
          <CheckSquare className="mr-2 h-4 w-4" aria-hidden="true" />
          Record Review
        </Button>
      </div>
    </form>
  );
}
