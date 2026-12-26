import {
  KillReasonSchema,
  LcaStatusSchema,
  QualificationStageSchema,
  StageGateStageSchema,
  gatesFor,
  getStageLabel,
  qualificationStepStatus,
  statusText,
} from '@/modules/projects/model';
import type { PrismProject, ProcessVariant } from '@/modules/projects/model';
import { YEAR_ERROR, hasLikelyYear, labelize } from '@/shared/lib/format-utils';
import { mergeEdits } from '@/shared/lib/patch';
import * as z from '@/shared/lib/zod';
import { ChecklistDraftSchema, checklistEntries } from './checklist';
import { ecoCheckItems } from './eco-design';
import type { HeldCondition } from './gate-conditions';
import { goBlockedBy, mustMeetGaps, recordedCriteria, type GateCriteria } from './gate-criteria';
import {
  DEFAULT_GATE_DELIVERABLES,
  GateConditionSchema,
  GateDeliverableSchema,
  GateReviewAttendeeSchema,
  GateReviewDecisionSchema,
  isGoDecision,
  type GateCondition,
  type GateDeliverable,
  type GateProjectState,
  type GateReviewDecision,
} from './gate-review';
import type { MeasuredAnswer } from './gate-numbers';
import { supplyCheckItems } from './supply-check';

/** The shortest rationale a review takes. */
const RATIONALE_MIN = 20;

/** The "Met when" choice for a condition no customer stage meets. */
export const MARKED_MET = 'marked-met';

/** The condition being written; restating keeps an earlier condition's id. */
const ConditionDraftSchema = z.object({ text: z.string(), owner: z.string(), due: z.string(), link: z.string(), restatingId: z.string().nullable() });
export type ConditionDraft = z.output<typeof ConditionDraftSchema>;

export const EMPTY_CONDITION_DRAFT: ConditionDraft = { text: '', owner: '', due: '', link: MARKED_MET, restatingId: null };

/** Whether anything of a condition has been entered. */
function hasConditionDraft(draft: ConditionDraft): boolean {
  return draft.text.trim() !== '' || draft.owner.trim() !== '' || draft.due !== '' || draft.link !== MARKED_MET;
}

export function isConditionTyped(draft: ConditionDraft): boolean {
  return draft.text.trim() !== '' && draft.owner.trim() !== '' && draft.due !== '' && hasLikelyYear(draft.due);
}

/** A customer stage a condition can wait on. */
export interface ConditionLinkOption {
  value: string;
  label: string;
  link: NonNullable<GateCondition['qualificationLink']>;
}

/** The stages the project's customers have still to reach. */
export function conditionLinkOptions(project: Pick<PrismProject, 'customerQualifications'>): ConditionLinkOption[] {
  return (project.customerQualifications ?? []).flatMap((q) =>
    QualificationStageSchema.options
      .filter((stage) => qualificationStepStatus(q, stage) !== 'reached')
      .map((stage) => ({
        value: `${q.id}|${stage}`,
        label: `${q.customer} reaches ${labelize(stage)}`,
        link: { customerQualificationId: q.id, stage },
      })),
  );
}

/** An earlier condition put back in the fields to be restated with a new date. */
export function restatedDraft(condition: GateCondition, linkOptions: readonly ConditionLinkOption[]): ConditionDraft {
  const link = condition.qualificationLink;
  const value = link ? `${link.customerQualificationId}|${link.stage}` : MARKED_MET;
  return {
    text: condition.text,
    owner: condition.owner,
    due: '',
    // The customer may be gone since: the link then has no option to show.
    link: linkOptions.some((option) => option.value === value) ? value : MARKED_MET,
    restatingId: condition.id,
  };
}

/** Everything the review form holds until it is recorded; the browser keeps it, so it is a schema. */
export const ReviewDraftSchema = z.object({
  mustMeet: z.partialRecord(z.string(), z.boolean()),
  shouldMeet: z.partialRecord(z.string(), z.union([z.number(), z.boolean()])),
  decision: GateReviewDecisionSchema.nullable(),
  /** Recycle only. */
  returnStage: StageGateStageSchema,
  /** Kill only. A draft kept before it was asked has none. */
  killReason: KillReasonSchema.nullable().default(null),
  rationale: z.string(),
  conditions: z.array(GateConditionSchema),
  conditionDraft: ConditionDraftSchema,
  nextGateDate: z.string(),
  reviewDate: z.string(),
  deliverables: z.array(GateDeliverableSchema),
  deliverableDraft: z.string(),
  supply: ChecklistDraftSchema,
  eco: ChecklistDraftSchema,
  lcaStatus: LcaStatusSchema.nullable(),
  attendees: z.array(GateReviewAttendeeSchema),
  attendeeDraft: z.object({ name: z.string(), role: z.string() }),
  minutes: z.string(),
});
export type ReviewDraft = z.output<typeof ReviewDraftSchema>;

/** The measured answers as the draft holds them: under both lists, as each reads only the criteria it asks. */
const measuredMet = (measured: Partial<Record<string, MeasuredAnswer>>) =>
  Object.fromEntries(Object.entries(measured).flatMap(([criterion, answer]) => (answer ? [[criterion, answer.met]] : [])));

/** A review with nothing decided yet: no decision is preselected, and only what the app measures is answered. `today` is YYYY-MM-DD. */
export function newReviewDraft(
  project: Pick<PrismProject, 'stage' | 'lcaStatus'>,
  gate: number,
  today: string,
  measured: Partial<Record<string, MeasuredAnswer>> = {},
): ReviewDraft {
  const met = measuredMet(measured);
  return {
    mustMeet: met,
    shouldMeet: met,
    decision: null,
    returnStage: project.stage,
    killReason: null,
    rationale: '',
    conditions: [],
    conditionDraft: EMPTY_CONDITION_DRAFT,
    nextGateDate: '',
    reviewDate: today,
    deliverables: (DEFAULT_GATE_DELIVERABLES[gate as 1 | 2 | 3 | 4 | 5] ?? []).map((label, i) => ({
      id: `d-${i}`,
      label,
      required: true,
      complete: false,
    })),
    deliverableDraft: '',
    supply: {},
    eco: {},
    lcaStatus: project.lcaStatus ?? null,
    attendees: [],
    attendeeDraft: { name: '', role: '' },
    minutes: '',
  };
}

/** The draft with its must-meets answered. A No takes back a Go already chosen, which it rules out. */
export function withMustMeets(draft: ReviewDraft, criteria: GateCriteria, mustMeet: ReviewDraft['mustMeet']): ReviewDraft {
  const blocked = draft.decision === 'go' && mustMeetGaps(criteria, mustMeet).notMet.length > 0;
  return { ...draft, mustMeet, decision: blocked ? null : draft.decision };
}

/**
 * A kept draft, opened again: what someone entered, on the form as it would open now (`fresh`). What
 * the app had filled in, as `opened` shows, is filled in anew: today's date, the project's LCA status
 * and the measured answers, which may rule out a Go chosen then.
 */
export function reopenedDraft(draft: ReviewDraft, opened: ReviewDraft, fresh: ReviewDraft, criteria: GateCriteria, measured: Partial<Record<string, MeasuredAnswer>>): ReviewDraft {
  const { merged } = mergeEdits(opened, draft, fresh);
  const met = measuredMet(measured);
  return withMustMeets({ ...merged, shouldMeet: { ...merged.shouldMeet, ...met } }, criteria, { ...merged.mustMeet, ...met });
}

/** Whether closing the form would lose something: an entry undone again leaves nothing to lose. */
export function isDraftChanged(draft: ReviewDraft, initial: ReviewDraft): boolean {
  return JSON.stringify(draft) !== JSON.stringify(initial);
}

/** What was typed in full counts as added, whether or not Add was pressed: a review never drops it. */
export function withTypedEntries(draft: ReviewDraft, linkOptions: readonly ConditionLinkOption[], newId: () => string): ReviewDraft {
  const { conditionDraft: condition, attendeeDraft: attendee, deliverableDraft } = draft;
  const settled = { ...draft };
  if (isConditionTyped(condition)) {
    const link = linkOptions.find((option) => option.value === condition.link)?.link;
    settled.conditions = [
      ...draft.conditions,
      {
        id: condition.restatingId ?? `cond-${newId()}`,
        text: condition.text.trim(),
        owner: condition.owner.trim(),
        dueDate: condition.due,
        ...(link ? { qualificationLink: link } : {}),
      },
    ];
    settled.conditionDraft = EMPTY_CONDITION_DRAFT;
  }
  if (attendee.name.trim() !== '' && attendee.role.trim() !== '') {
    settled.attendees = [
      ...draft.attendees,
      { id: `att-${newId()}`, name: attendee.name.trim(), role: attendee.role.trim(), signedOff: false },
    ];
    settled.attendeeDraft = { name: '', role: '' };
  }
  if (deliverableDraft.trim() !== '') {
    settled.deliverables = [
      ...draft.deliverables,
      { id: `custom-${newId()}`, label: deliverableDraft.trim(), required: false, complete: false },
    ];
    settled.deliverableDraft = '';
  }
  return settled;
}

/** A Go agrees the date of the next gate, when the process has one. */
export function asksNextGateDate(variant: ProcessVariant, gate: number, decision: GateReviewDecision | null): boolean {
  return decision !== null && isGoDecision(decision) && gatesFor(variant).some((g) => g > gate);
}

export interface ReviewContext {
  project: PrismProject;
  gate: number;
  criteria: GateCriteria;
  /** The conditions open when the review began, which a Go has to settle. */
  carried: readonly Pick<HeldCondition, 'condition' | 'status'>[];
  linkOptions: readonly ConditionLinkOption[];
}

/** Where a review is not ready to be recorded; the form marks the field of that name. */
export type ReviewField =
  | 'must-meet'
  | 'decision'
  | 'kill-reason'
  | 'rationale'
  | 'carried'
  | 'condition-text'
  | 'condition-owner'
  | 'condition-due'
  | 'next-gate-date'
  | 'review-date'
  | 'attendee-name'
  | 'attendee-role';

/**
 * What stops the review from being recorded, one message a field, in the order the form shows them.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (a Go takes a Yes to every must-meet; a Conditional Go is "subject to a condition being met within a specified time frame").
 */
export function reviewErrors(draft: ReviewDraft, { project, gate, criteria, carried, linkOptions }: ReviewContext): Map<ReviewField, string> {
  const errors = new Map<ReviewField, string>();
  const need = (field: ReviewField, ok: boolean, message: string) => {
    if (!ok) errors.set(field, message);
  };
  const needDay = (field: ReviewField, day: string, missing: string) => need(field, day !== '' && hasLikelyYear(day), day === '' ? missing : YEAR_ERROR);
  const { decision, conditions, conditionDraft, attendeeDraft } = withTypedEntries(draft, linkOptions, () => 'typed');
  const passes = decision !== null && isGoDecision(decision);
  const { unanswered, notMet } = mustMeetGaps(criteria, draft.mustMeet);
  const blocked = goBlockedBy(notMet);
  const rationale = draft.rationale.trim();

  need('must-meet', !passes || unanswered.length === 0, 'Answer Yes or No to each must-meet');
  need('decision', decision !== null && (decision !== 'go' || !blocked), blocked ?? 'Choose a decision');
  need('kill-reason', decision !== 'kill' || draft.killReason !== null, 'Choose a reason');
  need(
    'rationale',
    rationale.length >= RATIONALE_MIN,
    rationale === '' ? 'Rationale is required' : `Rationale must be at least ${RATIONALE_MIN} characters`,
  );
  if (passes) {
    // One being restated has its own errors until it is typed in full.
    const restated = decision === 'conditional-go' ? [conditionDraft.restatingId, ...conditions.map((c) => c.id)] : [];
    const settled = carried.every(({ condition, status }) => status === 'met' || restated.includes(condition.id));
    need('carried', settled, 'Mark each open condition met, or restate it under a Conditional Go');
  }
  if (decision === 'conditional-go') {
    if (hasConditionDraft(conditionDraft)) {
      need('condition-text', conditionDraft.text.trim() !== '', 'Say what has to be met');
      need('condition-owner', conditionDraft.owner.trim() !== '', 'Name an owner');
      needDay('condition-due', conditionDraft.due, 'Set a due date');
    } else {
      need('condition-text', conditions.length > 0, 'Add at least one condition');
    }
  }
  if (asksNextGateDate(project.processVariant, gate, decision)) needDay('next-gate-date', draft.nextGateDate, 'Next gate date is required');
  needDay('review-date', draft.reviewDate, 'Date is required');
  need('attendee-name', attendeeDraft.name.trim() !== '' || attendeeDraft.role.trim() === '', 'Name the attendee');
  need('attendee-role', attendeeDraft.role.trim() !== '' || attendeeDraft.name.trim() === '', 'Give the attendee a role');
  return errors;
}

/** The decision a draft with no errors records. */
export function reviewDecision(draft: ReviewDraft, decision: GateReviewDecision, context: ReviewContext, newId: () => string) {
  const { project, gate, criteria, linkOptions } = context;
  const { conditions, attendees, deliverables } = withTypedEntries(draft, linkOptions, newId);
  const supplyCheck = checklistEntries(supplyCheckItems(gate, project.processVariant), draft.supply);
  const ecoCheck = checklistEntries(ecoCheckItems(project.processVariant, gate), draft.eco);
  const minutes = draft.minutes.trim();
  return {
    projectId: project.id,
    gateNumber: gate,
    reviewDate: draft.reviewDate,
    attendees,
    deliverables,
    ...recordedCriteria(criteria, draft),
    decision,
    rationale: draft.rationale.trim(),
    ...(minutes ? { minutesSummary: minutes } : {}),
    ...(asksNextGateDate(project.processVariant, gate, decision) ? { nextGateDate: draft.nextGateDate } : {}),
    ...(decision === 'recycle' ? { returnStage: draft.returnStage } : {}),
    ...(decision === 'kill' && draft.killReason !== null ? { killReason: draft.killReason } : {}),
    ...(decision === 'conditional-go' ? { conditions } : {}),
    ...(supplyCheck.length > 0 ? { supplyCheck } : {}),
    ...(ecoCheck.length > 0 ? { ecoCheck } : {}),
    ...(draft.lcaStatus !== null && draft.lcaStatus !== project.lcaStatus ? { lcaStatus: draft.lcaStatus } : {}),
  };
}

/** The required deliverables not ticked, by name. */
export function openRequired(deliverables: readonly GateDeliverable[]): string[] {
  return deliverables.filter((d) => d.required && !d.complete).map((d) => d.label);
}

/** Where a recorded decision left the project: "Project killed.", "Project licensed out.", "Now in Development." */
export function decisionEffect(decision: GateReviewDecision, after: GateProjectState, variant: ProcessVariant): string {
  const { status, stage } = after;
  if (status === 'killed') return `Project ${statusText(after).toLowerCase()}.`;
  if (status === 'on-hold') return 'Project on hold.';
  if (status === 'completed') return 'Project complete.';
  return `${decision === 'recycle' ? 'Back to' : 'Now in'} ${getStageLabel(stage, variant)}.`;
}
