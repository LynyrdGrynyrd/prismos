/**
 * PrismOS import/export utilities.
 *
 * Full portfolio state export/import as JSON: projects, ideas, the portfolio (with
 * its settings), gate reviews, post-launch reviews, scenarios and this browser's
 * analytics inputs. The flat project CSV is modules/projects/model/project-csv.ts.
 *
 * All reads are validated with Zod safeParse. Malformed JSON and schema violations
 * return null rather than throwing.
 *
 * @see modules/projects/model/prism-project.ts
 * @see modules/ideas/model/idea-model.ts
 * @see modules/portfolio/model/prism-portfolio.ts
 */

import * as z from '@/shared/lib/zod';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { LegacyProjectDecisionsSchema, reviewsFromLegacyProjects } from '@/modules/gates/model/legacy-gate-decision';
import {
  StoredPostLaunchReviewSchema,
  withReviewType,
  type PostLaunchReview,
} from '@/modules/gates/model/post-launch-review';
import { StoredPrismProjectSchema } from '@/modules/projects/model/prism-project';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { ObjectiveSchema, ScorecardRecordSchema, objectivesFromLegacyOkrs } from '@/modules/strategy/model';

// ---------------------------------------------------------------------------
// JSON export schema
// ---------------------------------------------------------------------------

/**
 * Version 1.4.0: 1.2.0 added objectives (S-04), 1.3.0 the projects' key-result links (S-07), 1.4.0
 * the projects' scorecards (S-09).
 * Older files parse too: the parts added
 * since default to empty, a 1.0.0 file's analytics are absent, and OKRs a file keeps in
 * its portfolio settings become objectives on import.
 */
const ExportEnvelopeSchema = z.object({
  /** Identifies this as a PrismOS export for forward-compat detection. */
  _type: z.literal('prismos-export'),
  /** Semver-style schema version. Increment when the shape changes. */
  _version: z.string(),
  /** ISO 8601 timestamp when the export was created. */
  exportedAt: z.string(),
  projects: z.array(StoredPrismProjectSchema),
  ideas: z.array(IdeaModelSchema),
  portfolio: PortfolioSchema.nullable(),
  gateReviews: z.array(GateReviewRecordSchema).default([]),
  postLaunchReviews: z.array(StoredPostLaunchReviewSchema).default([]),
  scenarios: z.array(ScenarioSchema).default([]),
  objectives: z.array(ObjectiveSchema).default([]),
  scorecards: z.array(ScorecardRecordSchema).default([]),
  /**
   * Revenue and the gridlock threshold, which files exported before D-20 kept beside the portfolio.
   * Read on import only: newer files carry them in `portfolio.settings`.
   */
  analytics: z.object({ portfolioRevenue: z.number(), gridlockThreshold: z.number() }).exactOptional(),
});

type ExportEnvelope = z.output<typeof ExportEnvelopeSchema>;

/** What an import yields: every part of the envelope but its header. */
export type ImportedData = Omit<ExportEnvelope, '_type' | '_version' | 'exportedAt' | 'postLaunchReviews'> & {
  postLaunchReviews: PostLaunchReview[];
};

const EXPORT_VERSION = '1.4.0';

// ---------------------------------------------------------------------------
// JSON export
// ---------------------------------------------------------------------------

/**
 * Serialise the full portfolio state to a JSON string. Every part is required, so
 * an export cannot leave one out. PRISM evaluations are embedded inside each
 * `PrismProject`; gate decisions are the `gateReviews`; revenue and the gridlock
 * threshold are in `portfolio.settings` (D-20), so the file writes no `analytics`.
 */
export function exportToJson(data: Omit<ImportedData, 'analytics'>): string {
  const envelope: ExportEnvelope = {
    _type: 'prismos-export',
    _version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(envelope, null, 2);
}

// ---------------------------------------------------------------------------
// JSON import
// ---------------------------------------------------------------------------

/**
 * Parse and validate a PrismOS JSON export string (1.4.0 down to 1.0.0). A file saved
 * before G-01 keeps gate decisions inside its projects (`gateDecisions`); they come
 * back as gate reviews. A post-launch review saved before G-06 gets its review type
 * (`withReviewType`).
 *
 * Returns the validated payload or `null` if the input is malformed JSON,
 * fails Zod validation, or is not a recognised PrismOS export envelope.
 * Never throws.
 */
export function importFromJson(json: string): ImportedData | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const result = ExportEnvelopeSchema.safeParse(parsed);
  const legacy = z.object({ projects: z.array(LegacyProjectDecisionsSchema) }).safeParse(parsed);
  if (!result.success || !legacy.success) {
    return null;
  }

  const { _type, _version, exportedAt, ...data } = result.data;
  const completed = new Set(data.projects.filter((p) => p.status === 'completed').map((p) => p.id));
  // A file from before S-04 keeps its OKRs in the portfolio settings: they become objectives, ids kept.
  let { portfolio, objectives } = data;
  if (portfolio?.settings.okrs) {
    const { okrs, ...settings } = portfolio.settings;
    if (objectives.length === 0) objectives = objectivesFromLegacyOkrs(okrs, portfolio.id, exportedAt);
    portfolio = { ...portfolio, settings };
  }
  return {
    ...data,
    portfolio,
    objectives,
    gateReviews: [...data.gateReviews, ...reviewsFromLegacyProjects(legacy.data.projects, data.gateReviews)],
    postLaunchReviews: data.postLaunchReviews.map((review) => withReviewType(review, completed)),
  };
}
