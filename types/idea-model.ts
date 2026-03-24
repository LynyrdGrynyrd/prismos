/**
 * PrismOS Idea entity — ideas pipeline (submit → under-review → promoted → declined).
 *
 * The ideas pipeline is the pre-gate funnel: ideas are submitted, triaged,
 * optionally PRISM-scored, then either promoted to a full project or declined.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */

import { z } from 'zod';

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
  /** ISO 8601 timestamp of submission. */
  submittedAt: z.string(),
  status: IdeaStatusSchema,
  /**
   * Quick numeric score (0-10) for lightweight triage before a full PRISM evaluation.
   * Not a PRISM score — just a rough idea quality signal.
   */
  score: z.number().min(0).max(10).optional(),
  /**
   * ID of the PrismProject this idea was promoted to.
   * Only present when status === 'promoted'.
   */
  promotedToProjectId: z.string().optional(),
  /** Reason for declining the idea. Only present when status === 'declined'. */
  declineReason: z.string().optional(),
  /** Optional PRISM evaluation ID if the idea was formally PRISM-scored before promotion decision. */
  prismEvaluationId: z.string().optional(),
  /** Free-form notes from the reviewer. */
  reviewNotes: z.string().optional(),
  /** ISO 8601 timestamp of last status change. */
  reviewedAt: z.string().optional(),
  /** Name/ID of reviewer who made the promotion or decline decision. */
  reviewedBy: z.string().optional(),
  /** Tags for categorization. */
  tags: z.array(z.string()).optional(),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
});

export interface IdeaModel {
  id: string;
  title: string;
  description: string;
  submittedBy: string;
  submittedAt: string;
  status: IdeaStatus;
  score?: number;
  promotedToProjectId?: string;
  declineReason?: string;
  prismEvaluationId?: string;
  reviewNotes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export type IdeaModelInput = z.infer<typeof IdeaModelSchema>;
