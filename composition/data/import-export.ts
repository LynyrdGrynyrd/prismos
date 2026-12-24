/**
 * PrismOS import/export utilities.
 *
 * Full portfolio state export/import as JSON: projects, ideas, the portfolio (with
 * its settings), gate reviews, post-launch reviews, scenarios, objectives and
 * scorecards. The flat project CSV is modules/projects/model/project-csv.ts.
 *
 * All reads are validated with Zod safeParse. A file that cannot be imported says why
 * rather than throwing.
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
 * The JSON is compact, as storage is: indenting doubles the file, and a backup too
 * large to import again is no backup.
 */
export function exportToJson(data: Omit<ImportedData, 'analytics'>): string {
  const envelope: ExportEnvelope = {
    _type: 'prismos-export',
    _version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  return JSON.stringify(envelope);
}

// ---------------------------------------------------------------------------
// JSON import
// ---------------------------------------------------------------------------

const NOT_AN_EXPORT = { error: 'it is not a PrismOS export.' };

const VersionSchema = z.string().regex(/^\d+\.\d+\.\d+$/);
const HeaderSchema = z.object({ _type: z.literal('prismos-export'), _version: VersionSchema });

/** Whether a format version has parts this one does not know: a later major or minor number. */
function isNewer(version: string): boolean {
  const [major = 0, minor = 0] = version.split('.').map(Number);
  const [ourMajor = 0, ourMinor = 0] = EXPORT_VERSION.split('.').map(Number);
  return major > ourMajor || (major === ourMajor && minor > ourMinor);
}

/** What one record of each list is called in a message. */
const RECORD_NAMES: Record<string, string> = {
  projects: 'project',
  ideas: 'idea',
  gateReviews: 'gate review',
  postLaunchReviews: 'post-launch review',
  scenarios: 'scenario',
  objectives: 'objective',
  scorecards: 'scorecard',
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Where in the file a problem is: "project “Trial grade”: financials.devCost". */
function placeOf(file: Record<string, unknown>, path: readonly PropertyKey[]): string {
  const [list = '', index, ...field] = path;
  const records = file[String(list)];
  const kind = RECORD_NAMES[String(list)];
  if (kind === undefined || typeof index !== 'number' || !Array.isArray(records)) return path.map(String).join('.');
  const record: unknown = records[index];
  const name = isObject(record) ? (record['name'] ?? record['title'] ?? record['id']) : undefined;
  const called = typeof name === 'string' ? `${kind} “${name}”` : `${kind} ${index + 1}`;
  return field.length === 0 ? called : `${called}: ${field.map(String).join('.')}`;
}

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}(T|$)/.test(value) && !Number.isNaN(Date.parse(value));

/**
 * The path of the first value under a date's name that is not a date, or null. The schemas take any
 * string there, and one bad date crashes the pages that draw it. An optional date left blank is
 * one that is not set.
 */
function findBadDate(value: unknown, path: readonly (string | number)[] = [], datesOnly = false): (string | number)[] | null {
  if (typeof value === 'string') {
    const key = String(path.at(-1));
    const named = datesOnly || key === 'at' || /(At|Date)$/.test(key);
    const blank = value === '' && key !== 'createdAt' && key !== 'updatedAt';
    return named && !blank && !isDate(value) ? [...path] : null;
  }
  if (!isObject(value)) return null;
  for (const [key, part] of Object.entries(value)) {
    const bad = findBadDate(part, [...path, Array.isArray(value) ? Number(key) : key], datesOnly || key === 'projectedGateDates');
    if (bad) return bad;
  }
  return null;
}

/**
 * Parse and validate a PrismOS JSON export string (1.4.0 down to 1.0.0). A file saved
 * before G-01 keeps gate decisions inside its projects (`gateDecisions`); they come
 * back as gate reviews. A post-launch review saved before G-06 gets its review type
 * (`withReviewType`).
 *
 * Returns the validated payload, or why the file cannot be imported, to follow
 * "<file> was not imported: ". A file of a newer format is refused: its parts this
 * version does not know would be lost. Never throws.
 */
export function importFromJson(json: string): { data: ImportedData } | { error: string } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return NOT_AN_EXPORT;
  }

  const header = HeaderSchema.safeParse(parsed);
  if (!header.success || !isObject(parsed)) return NOT_AN_EXPORT;
  if (isNewer(header.data._version)) {
    return {
      error: `it comes from a newer version of PrismOS (export format ${header.data._version}). Reload this page to update, then try again.`,
    };
  }

  const result = ExportEnvelopeSchema.safeParse(parsed);
  const legacy = z.object({ projects: z.array(LegacyProjectDecisionsSchema) }).safeParse(parsed);
  if (!result.success || !legacy.success) {
    const [first, ...more] = (result.success ? legacy.error : result.error)?.issues ?? [];
    const others = more.length > 0 ? ` (and ${more.length} more)` : '';
    return { error: `${placeOf(parsed, first?.path ?? [])} is not valid${others}.` };
  }
  const badDate = findBadDate(result.data);
  if (badDate) return { error: `${placeOf(parsed, badDate)} is not a date.` };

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
    data: {
      ...data,
      portfolio,
      objectives,
      gateReviews: [...data.gateReviews, ...reviewsFromLegacyProjects(legacy.data.projects, data.gateReviews)],
      postLaunchReviews: data.postLaunchReviews.map((review) => withReviewType(review, completed)),
    },
  };
}
