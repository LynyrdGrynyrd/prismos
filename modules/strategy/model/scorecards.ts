import * as z from '@/shared/lib/zod';
import { SPARK_ITEM_IDS } from './spark';
import { VBS_ITEM_IDS } from './vbs';

/** The scorecards a project can carry: the VBS (S-09) beside PRISM, and SPARK (S-11) for AI adoption. */
export const SCORECARD_KINDS = ['vbs-2023', 'spark-2025'] as const;

/** One rater's scores on a scorecard: 0-10 whole numbers by item id; an item not yet scored is absent. */
export const ScorecardRaterSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  /** The average evaluator is the gatekeepers' mean; team scores stay apart (Cooper & Sommer 2023). */
  role: z.enum(['gatekeeper', 'team']),
  /** The account the row belongs to, in DB mode: an evaluator changes only their own. */
  userId: z.string().exactOptional(),
  scores: z.record(z.string(), z.number().int().min(0).max(10)),
  /** When the rater last scored. */
  scoredAt: z.string(),
});

export type ScorecardRater = z.output<typeof ScorecardRaterSchema>;

const ITEMS: Record<(typeof SCORECARD_KINDS)[number], { name: string; ids: ReadonlySet<string> }> = {
  'vbs-2023': { name: 'VBS', ids: new Set(VBS_ITEM_IDS) },
  'spark-2025': { name: 'SPARK', ids: new Set(SPARK_ITEM_IDS) },
};

/**
 * A project's scorecard at one gate (S-09): one record per project, kind and gate, holding each
 * rater's scores. Never feeds Ps, ECV or PI.
 */
export const ScorecardRecordSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    kind: z.enum(SCORECARD_KINDS),
    /** The gate the scoring is for, 1-5. */
    gateNumber: z.number().int().min(1).max(5),
    /** In order; each id once, since the database keys a rater by its scorecard and its id. */
    raters: z.array(ScorecardRaterSchema),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .superRefine((record, ctx) => {
    if (new Set(record.raters.map((rater) => rater.id)).size !== record.raters.length) {
      ctx.addIssue({ code: 'custom', path: ['raters'], message: 'Each rater id once' });
    }
    // A record scores only its own scorecard's items.
    const items = ITEMS[record.kind];
    record.raters.forEach((rater, index) => {
      for (const itemId of Object.keys(rater.scores)) {
        if (!items.ids.has(itemId)) {
          ctx.addIssue({ code: 'custom', path: ['raters', index, 'scores', itemId], message: `Not a ${items.name} item` });
        }
      }
    });
  });

export type ScorecardRecord = z.output<typeof ScorecardRecordSchema>;
