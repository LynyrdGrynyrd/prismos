/**
 * The gate decision a project carried in `gateDecisions` before G-01 made the gate review the
 * only decision record. The data boundary (`composition/data`: localStorage load and JSON
 * import) parses it with this schema and turns it into a review; DB mode converts its rows in
 * the migration that dropped the column (`drizzle/0002_gate_decisions_to_reviews.sql`), with
 * the same mapping.
 */

import * as z from '@/shared/lib/zod';
import { EcvSnapshotSchema } from '@/modules/financials/model';
import {
  GateReviewDecisionSchema,
  MustMeetCriterionSchema,
  ShouldMeetCriterionSchema,
  type GateReviewRecord,
} from './gate-review';

export const LegacyGateDecisionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  gate: z.number().int().min(1).max(5),
  date: z.string(),
  decision: GateReviewDecisionSchema,
  mustMeetCriteria: z.array(MustMeetCriterionSchema),
  shouldMeetCriteria: z.array(ShouldMeetCriterionSchema),
  resourcesCommitted: z.boolean(),
  committedFTEs: z.number().min(0).exactOptional(),
  committedBudget: z.number().min(0).exactOptional(),
  notes: z.string(),
  ecvSnapshot: EcvSnapshotSchema.exactOptional(),
  prismEvaluationId: z.string().exactOptional(),
  decidedBy: z.string().exactOptional(),
});
export type LegacyGateDecision = z.output<typeof LegacyGateDecisionSchema>;

/** A stored project as far as its legacy decisions go: the rest of the record is read elsewhere. */
export const LegacyProjectDecisionsSchema = z.object({
  id: z.string(),
  gateDecisions: z.array(LegacyGateDecisionSchema).default([]),
});
export type LegacyProjectDecisions = z.output<typeof LegacyProjectDecisionsSchema>;

/**
 * The review a legacy decision becomes. The id is derived from the project and the decision's
 * own id, so converting the same decision twice gives the same review. The decision's date is
 * the review's creation time; a date that cannot be read becomes the epoch, so the review never
 * counts as the latest. Empty notes become the decision's name ("Go"), since a review needs a
 * rationale; the snapshot has no Ps, PI or PRISM score, which the legacy record did not keep.
 */
export function fromLegacyGateDecision(projectId: string, d: LegacyGateDecision): GateReviewRecord {
  const decidedAt = Date.parse(d.date);
  const createdAt = new Date(Number.isNaN(decidedAt) ? 0 : decidedAt).toISOString();
  return {
    id: `gr-legacy-${projectId}-${d.id}`,
    projectId,
    gateNumber: d.gate,
    reviewDate: d.date,
    attendees: [],
    deliverables: [],
    decision: d.decision,
    rationale: d.notes.trim() === '' ? d.decision[0]!.toUpperCase() + d.decision.slice(1) : d.notes,
    mustMeet: d.mustMeetCriteria,
    shouldMeet: d.shouldMeetCriteria,
    resourcesCommitted: d.resourcesCommitted,
    ...(d.committedFTEs !== undefined && { committedFtes: d.committedFTEs }),
    ...(d.committedBudget !== undefined && { committedBudget: d.committedBudget }),
    ...(d.decidedBy !== undefined && { decidedBy: d.decidedBy }),
    ...(d.prismEvaluationId !== undefined && { prismEvaluationId: d.prismEvaluationId }),
    ...(d.ecvSnapshot !== undefined && {
      snapshot: { ...d.ecvSnapshot, ps: null, prismScore: null, pi: null, resourcesRemaining: null },
    }),
    createdAt,
    updatedAt: createdAt,
  };
}

/** The reviews the projects' legacy decisions become, less any review already in `existing` (same id). */
export function reviewsFromLegacyProjects(
  projects: readonly LegacyProjectDecisions[],
  existing: readonly GateReviewRecord[],
): GateReviewRecord[] {
  const seen = new Set(existing.map((review) => review.id));
  const added: GateReviewRecord[] = [];
  for (const project of projects) {
    for (const decision of project.gateDecisions) {
      const review = fromLegacyGateDecision(project.id, decision);
      if (seen.has(review.id)) continue;
      seen.add(review.id);
      added.push(review);
    }
  }
  return added;
}
