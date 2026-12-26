/**
 * Pippin Idea entity — ideas pipeline (submit → under-review → promoted → declined).
 *
 * The ideas pipeline is the pre-gate funnel: ideas are submitted, triaged,
 * optionally PRISM-scored, then either promoted to a full project or declined.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */

import * as z from '@/shared/lib/zod';

// ---------------------------------------------------------------------------
// Idea status
// ---------------------------------------------------------------------------

export const IdeaStatusSchema = z.enum([
  'submitted',
  'under-review',
  'promoted',
  'declined',
]);
export type IdeaStatus = z.infer<typeof IdeaStatusSchema>;

// ---------------------------------------------------------------------------
// Idea
// ---------------------------------------------------------------------------

/**
 * An idea in the ideas pipeline.
 * When an idea is promoted, it spawns a PrismProject.
 */
export const IdeaModelSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string(),
  submittedBy: z.string(),
  /** The name of the token an AI agent sent it with, for `submittedBy`; absent for one a person submitted. */
  agent: z.string().exactOptional(),
  /** ISO 8601 timestamp of submission. */
  submittedAt: z.string(),
  status: IdeaStatusSchema,
  /**
   * Quick numeric score (0-10) for lightweight triage before a full PRISM evaluation.
   * Not a PRISM score — just a rough idea quality signal.
   */
  score: z.number().min(0).max(10).exactOptional(),
  /**
   * ID of the PrismProject this idea was promoted to.
   * Only present when status === 'promoted'.
   */
  promotedToProjectId: z.string().exactOptional(),
  /** Reason for declining the idea. Only present when status === 'declined'. */
  declineReason: z.string().exactOptional(),
  /** Optional PRISM evaluation ID if the idea was formally PRISM-scored before promotion decision. */
  prismEvaluationId: z.string().exactOptional(),
  /** Free-form notes from the reviewer. */
  reviewNotes: z.string().exactOptional(),
  /** ISO 8601 timestamp of last status change. */
  reviewedAt: z.string().exactOptional(),
  /** Name/ID of reviewer who made the promotion or decline decision. */
  reviewedBy: z.string().exactOptional(),
  /** Tags for categorization. */
  tags: z.array(z.string()).exactOptional(),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
});

export type IdeaModel = z.output<typeof IdeaModelSchema>;
