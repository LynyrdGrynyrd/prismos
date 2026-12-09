/**
 * PrismOS Gate decision types — "gates with teeth" three-layer architecture.
 *
 * Gates enforce: must-meet criteria (binary pass/fail) + should-meet criteria (scored)
 * + resource commitment on Go decisions.
 *
 * "Gates with teeth" principle: a Go without resource commitment is a hollow Go.
 * resourcesCommitted: true is REQUIRED for a Go decision.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */

import { z } from 'zod';
import { EcvSnapshotSchema } from '@/modules/financials/model';
import type { EcvSnapshot } from '@/modules/financials/model';

// ---------------------------------------------------------------------------
// Gate decision enums
// ---------------------------------------------------------------------------

export const GateDecisionOutcomeSchema = z.enum(['go', 'kill', 'hold', 'recycle']);
export type GateDecisionOutcome = z.infer<typeof GateDecisionOutcomeSchema>;

// ---------------------------------------------------------------------------
// Must-meet criteria (binary)
// ---------------------------------------------------------------------------

/**
 * A binary must-meet gate criterion. All must-meet criteria must be met for a Go.
 * A single 'false' should trigger a Kill or Hold recommendation.
 */
export const MustMeetCriterionSchema = z.object({
  /** Criterion label, e.g., "Market research completed", "IP freedom-to-operate confirmed". */
  criterion: z.string(),
  met: z.boolean(),
  notes: z.string().optional(),
});

export interface MustMeetCriterion {
  criterion: string;
  met: boolean;
  notes?: string;
}

// ---------------------------------------------------------------------------
// Should-meet criteria (scored)
// ---------------------------------------------------------------------------

/**
 * A scored should-meet gate criterion. Used for aggregated gate scorecard.
 * Score 0-10; no single threshold kills a project but low aggregate raises a flag.
 */
export const ShouldMeetCriterionSchema = z.object({
  /** Criterion label, e.g., "Business case attractiveness", "Strategic alignment". */
  criterion: z.string(),
  /** Score 0-10. Use discrete button input — no sliders. */
  score: z.number().min(0).max(10),
  notes: z.string().optional(),
});

export interface ShouldMeetCriterion {
  criterion: string;
  score: number;
  notes?: string;
}

// ---------------------------------------------------------------------------
// Gate Decision
// ---------------------------------------------------------------------------

/**
 * A gate decision record — the output of a gate review meeting.
 *
 * Key spec fields:
 * - resourcesCommitted: Go decisions MUST have this true ("gates with teeth").
 * - committedFTEs + committedBudget: detail what was committed.
 * - ecvSnapshot: point-in-time ECV captured at decision time for time-series.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const GateDecisionModelSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** Gate number 1-5. Determines which ECV formula and criteria templates apply. */
  gate: z.number().int().min(1).max(5),
  /** ISO 8601 date of the gate meeting. */
  date: z.string(),
  decision: GateDecisionOutcomeSchema,
  mustMeetCriteria: z.array(MustMeetCriterionSchema),
  shouldMeetCriteria: z.array(ShouldMeetCriterionSchema),
  /**
   * "Gates with teeth": a Go decision MUST commit resources.
   * If decision === 'go' and resourcesCommitted === false, warn the user —
   * this is a "hollow Go" and indicates governance weakness.
   */
  resourcesCommitted: z.boolean(),
  /** Full-time equivalents committed to the next stage. Only set when resourcesCommitted === true. */
  committedFTEs: z.number().min(0).optional(),
  /** Budget (in portfolio currency) committed to the next stage. Only set when resourcesCommitted === true. */
  committedBudget: z.number().min(0).optional(),
  /** Rationale / decision summary. */
  notes: z.string(),
  /** Point-in-time ECV snapshot for time-series tracking. Null at Gate 1 (too early). */
  ecvSnapshot: EcvSnapshotSchema.optional(),
  /** ID of the PRISM evaluation used at this gate, if any. */
  prismEvaluationId: z.string().optional(),
  /** Who made the decision (name or ID). */
  decidedBy: z.string().optional(),
});

export interface GateDecisionModel {
  id: string;
  projectId: string;
  /** Gate number 1-5. Determines which ECV formula and criteria templates apply. */
  gate: number;
  /** ISO 8601 date of the gate meeting. */
  date: string;
  decision: GateDecisionOutcome;
  mustMeetCriteria: MustMeetCriterion[];
  shouldMeetCriteria: ShouldMeetCriterion[];
  /**
   * "Gates with teeth": a Go decision MUST commit resources.
   * If decision === 'go' and resourcesCommitted === false, warn the user —
   * this is a "hollow Go" and indicates governance weakness.
   */
  resourcesCommitted: boolean;
  committedFTEs?: number;
  committedBudget?: number;
  notes: string;
  ecvSnapshot?: EcvSnapshot;
  prismEvaluationId?: string;
  decidedBy?: string;
}

export type GateDecisionModelInput = z.infer<typeof GateDecisionModelSchema>;

// Re-export for convenience
export type { EcvSnapshot } from '@/modules/financials/model';
