import * as z from '@/shared/lib/zod';
import { EcvSnapshotSchema } from '@/modules/financials/model';
import { PsModelConfigSchema } from '@/modules/prism/model';
import { KillReasonSchema, LcaStatusSchema, PrismProjectStatusSchema, QualificationStageSchema, StageGateStageSchema } from '@/modules/projects/model';
import { EcoCheckSchema } from './eco-design';
import { SupplyCheckSchema } from './supply-check';

export const GateReviewAttendeeSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  role: z.string().min(1),
  signedOff: z.boolean().default(false),
  /** ISO 8601, when the sign-off was ticked; absent in reviews recorded before it was kept. */
  signedAt: z.string().exactOptional(),
  /** Who ticked it: in DB mode the server puts the signed-in user's name here. */
  signedBy: z.string().exactOptional(),
});
export type GateReviewAttendee = z.infer<typeof GateReviewAttendeeSchema>;

/** An attendee signed off at `now` (ISO 8601), or with the sign-off taken back. */
export function withSignOff({ id, name, role }: GateReviewAttendee, signedOff: boolean, now: string): GateReviewAttendee {
  return { id, name, role, signedOff, ...(signedOff ? { signedAt: now } : {}) };
}

export const GateDeliverableSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  required: z.boolean(),
  complete: z.boolean().default(false),
});
export type GateDeliverable = z.infer<typeof GateDeliverableSchema>;

export const GateReviewDecisionSchema = z.enum(['go', 'conditional-go', 'kill', 'hold', 'recycle']);
export type GateReviewDecision = z.infer<typeof GateReviewDecisionSchema>;

/**
 * Reviews in the order they were recorded. Sorts are stable, so two recorded at the same instant
 * keep the store's order, which is the order they were recorded in: sort the store's list, not a view.
 */
export function byRecorded(a: Pick<GateReviewRecord, 'createdAt'>, b: Pick<GateReviewRecord, 'createdAt'>): number {
  return a.createdAt.localeCompare(b.createdAt);
}

/** Go and Conditional Go pass the gate alike; a Conditional Go adds conditions to meet by a date. */
export function isGoDecision(decision: GateReviewDecision): boolean {
  return decision === 'go' || decision === 'conditional-go';
}

/**
 * A condition of a Conditional Go, to be met by its due date. A linked condition is met when
 * the customer reaches the stage, derived, never stored; any other is met when marked met.
 * Restated at a later gate, a condition keeps its id: the latest review holding it is where it lives.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (a Go "subject to a condition being met
 *   within a specified time frame"; the gatekeepers make sure it is met).
 */
export const GateConditionSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  owner: z.string().min(1),
  /** YYYY-MM-DD. */
  dueDate: z.iso.date(),
  /** ISO 8601, when it was marked met. */
  metAt: z.string().exactOptional(),
  qualificationLink: z
    .object({ customerQualificationId: z.string(), stage: QualificationStageSchema })
    .exactOptional(),
});
export type GateCondition = z.output<typeof GateConditionSchema>;

/** A criterion the review left open, kept so the record says it was. Reviews recorded before leave it out. */
const UnansweredCriterionSchema = z.object({ criterion: z.string(), unanswered: z.literal(true) });

/** A binary must-meet criterion: all must be met for a Go, so only another decision leaves one unanswered. */
export const MustMeetCriterionSchema = z.union([
  z.object({ criterion: z.string(), met: z.boolean(), notes: z.string().exactOptional() }),
  UnansweredCriterionSchema,
]);
export type MustMeetCriterion = z.output<typeof MustMeetCriterionSchema>;

/**
 * A should-meet criterion scored 0-10, or met or not when it states a threshold (`isThreshold`); a low
 * total raises a flag but no single answer kills. Reviews recorded before thresholds took a Yes or No
 * hold a score for them.
 */
export const ShouldMeetCriterionSchema = z.union([
  z.object({ criterion: z.string(), score: z.number().min(0).max(10), notes: z.string().exactOptional() }),
  z.object({ criterion: z.string(), met: z.boolean(), notes: z.string().exactOptional() }),
  UnansweredCriterionSchema,
]);
export type ShouldMeetCriterion = z.output<typeof ShouldMeetCriterionSchema>;

/**
 * The project's numbers when the decision was recorded: the ECV at the review gate with its
 * inputs, plus Ps and the PRISM score (null unless all 7 criteria are scored), PI and the
 * resources still to be spent.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export const GateSnapshotSchema = EcvSnapshotSchema.extend({
  ps: z.number().min(0).max(1).nullable(),
  prismScore: z.number().nullable(),
  pi: z.number().nullable(),
  resourcesRemaining: z.number().nullable(),
  // What a later check of Ps against outcomes needs, frozen with the decision.
  // Present only with a complete scorecard; absent in snapshots recorded before 2026-12-15.
  /** The seven criterion scores behind `prismScore`. */
  mainScores: z.record(z.string(), z.number()).exactOptional(),
  /** The sub-factor wording they answer (`PRISM_CRITERIA_VERSION`; 1 is the earlier wording). */
  criteriaVersion: z.number().int().exactOptional(),
  /** The score-to-Ps conversion that gave `ps`. */
  psModel: PsModelConfigSchema.exactOptional(),
  /** When the probability inputs were last entered; absent when they never were. */
  probabilitiesSetAt: z.string().exactOptional(),
  /** The assumptions due by the gate and any already proved wrong, in the words they had, with their answer; without `held`, untested. */
  assumptions: z.array(z.object({ text: z.string(), held: z.boolean().exactOptional() })).exactOptional(),
});
export type GateSnapshot = z.output<typeof GateSnapshotSchema>;

/** Where the project stood just before or just after a decision. */
export const GateProjectStateSchema = z.object({
  stage: StageGateStageSchema,
  gateNumber: z.number().int().min(1).max(5),
  status: PrismProjectStatusSchema,
  /** The next gate date it held, null for none; absent in reviews recorded before Undo (wave 3B). */
  nextGateDate: z.string().nullable().exactOptional(),
  /** Its requested gate review, null for none; absent in reviews recorded before the gate monitor. */
  gateReviewRequestedAt: z.string().nullable().exactOptional(),
  /** Its LCA status, null for none; absent in reviews recorded before the review could set it. */
  lcaStatus: LcaStatusSchema.nullable().exactOptional(),
  /** Why a Kill killed it, as the meeting decided: the project's own reason can change later. Absent when nobody said. */
  killReason: KillReasonSchema.exactOptional(),
});
export type GateProjectState = z.output<typeof GateProjectStateSchema>;

/**
 * A recorded gate decision, the only one Pippin keeps. "Gates with teeth": a Go should
 * commit resources (`resourcesCommitted`, with FTEs and budget).
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const GateReviewRecordSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  gateNumber: z.number().int().min(1).max(5),
  reviewDate: z.string(),
  attendees: z.array(GateReviewAttendeeSchema).default([]),
  deliverables: z.array(GateDeliverableSchema).default([]),
  decision: GateReviewDecisionSchema,
  rationale: z.string().min(1),
  minutesSummary: z.string().exactOptional(),
  mustMeet: z.array(MustMeetCriterionSchema).default([]),
  shouldMeet: z.array(ShouldMeetCriterionSchema).default([]),
  resourcesCommitted: z.boolean().exactOptional(),
  committedFtes: z.number().min(0).exactOptional(),
  committedBudget: z.number().min(0).exactOptional(),
  /** Who made the decision, such as a review board. */
  decidedBy: z.string().exactOptional(),
  /** Who recorded it: in DB mode the server puts the signed-in user's name here. */
  recordedBy: z.string().exactOptional(),
  prismEvaluationId: z.string().exactOptional(),
  before: GateProjectStateSchema.exactOptional(),
  after: GateProjectStateSchema.exactOptional(),
  /** ISO date agreed for the next gate. */
  nextGateDate: z.string().exactOptional(),
  /** A Conditional Go's conditions. */
  conditions: z.array(GateConditionSchema).exactOptional(),
  /** The supply and vulnerability answers, at Gates 2, 3 and 4. */
  supplyCheck: SupplyCheckSchema.exactOptional(),
  /** The eco-design answers for the stage just finished. */
  ecoCheck: EcoCheckSchema.exactOptional(),
  snapshot: GateSnapshotSchema.exactOptional(),
  createdAt: z.string(),
  updatedAt: z.string(),
}).refine((review) => review.decision !== 'conditional-go' || (review.conditions?.length ?? 0) > 0, {
  message: 'A Conditional Go needs at least one condition',
  path: ['conditions'],
});
export type GateReviewRecord = z.output<typeof GateReviewRecordSchema>;

/**
 * What the team brings to each gate: the work of the stage the gate closes.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (docs/research/03-stage-gate-process.md, "Gate Descriptions and Criteria").
 */
export const DEFAULT_GATE_DELIVERABLES: Record<1|2|3|4|5, string[]> = {
  1: ['Idea brief'],
  2: ['Preliminary market assessment', 'Preliminary technical assessment'],
  3: ['Detailed market study (VoC)', 'Detailed technical assessment', 'Full business case', 'Project charter', 'Resource plan', 'Risk assessment'],
  4: ['Validated prototype', 'Test plan', 'Market launch plan', 'Updated financial projections'],
  5: ['Test results', 'Launch readiness checklist', 'Post-launch review plan'],
};
