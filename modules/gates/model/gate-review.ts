import { z } from '@/shared/lib/zod';

export const GateReviewAttendeeSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  role: z.string().min(1),
  signedOff: z.boolean().default(false),
});
export type GateReviewAttendee = z.infer<typeof GateReviewAttendeeSchema>;

export const GateDeliverableSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  required: z.boolean(),
  complete: z.boolean().default(false),
});
export type GateDeliverable = z.infer<typeof GateDeliverableSchema>;

export const GateReviewDecisionSchema = z.enum(['go', 'kill', 'hold', 'recycle']);
export type GateReviewDecision = z.infer<typeof GateReviewDecisionSchema>;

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
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type GateReviewRecord = z.infer<typeof GateReviewRecordSchema>;

export const DEFAULT_GATE_DELIVERABLES: Record<1|2|3|4|5, string[]> = {
  1: ['Preliminary market assessment', 'Preliminary technical assessment'],
  2: ['Detailed market study (VoC)', 'Detailed technical assessment', 'Business case draft'],
  3: ['Full business case', 'Project charter', 'Resource plan', 'Risk assessment'],
  4: ['Validated prototype', 'Market launch plan', 'Updated financial projections'],
  5: ['Launch readiness checklist', 'Post-launch review plan'],
};
