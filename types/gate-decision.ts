import { z } from 'zod';

export const GateDecisionOutcomeEnum = z.enum(['advance', 'hold', 'pivot', 'kill']);

export const GateDecisionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  gateId: z.string(),
  date: z.string(),
  decision: GateDecisionOutcomeEnum,
  rationale: z.string(),
  keyMetrics: z.string().optional(),
  conditions: z.string().optional(),
  dissentingNotes: z.string().optional(),
  decidedBy: z.string(),
  prismEvaluationId: z.string().optional(),
});

export type GateDecisionOutcome = z.infer<typeof GateDecisionOutcomeEnum>;
export type GateDecision = z.infer<typeof GateDecisionSchema>;
