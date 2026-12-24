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
import { DATA_FORMAT, isNewerFormat } from './data-format';
import { misfits, withoutOrphans } from './replace-all-snapshot';

// ---------------------------------------------------------------------------
// JSON export schema
// ---------------------------------------------------------------------------

/**
 * Its version is DATA_FORMAT. Older files parse too: the parts added since default to empty, a
 * 1.0.0 file's analytics are absent, and OKRs a file keeps in its portfolio settings become
 * objectives on import.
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
   * Revenue and the gridlock threshold, which older files keep beside the portfolio.
   * Read on import only: newer files carry them in `portfolio.settings`.
   */
  analytics: z.object({ portfolioRevenue: z.number(), gridlockThreshold: z.number() }).exactOptional(),
});

type ExportEnvelope = z.output<typeof ExportEnvelopeSchema>;

/** What an import yields: every part of the envelope but its header. */
export type ImportedData = Omit<ExportEnvelope, '_type' | '_version' | 'exportedAt' | 'postLaunchReviews'> & {
  postLaunchReviews: PostLaunchReview[];
};

// ---------------------------------------------------------------------------
// JSON export
// ---------------------------------------------------------------------------

/**
 * Serialise the full portfolio state to a JSON string. Every part is required, so
 * an export cannot leave one out. PRISM evaluations are embedded inside each
 * `PrismProject`; gate decisions are the `gateReviews`; revenue and the gridlock
 * threshold are in `portfolio.settings`, so the file writes no `analytics`.
 * The JSON is compact, as storage is: indenting doubles the file, and a backup too
 * large to import again is no backup.
 */
export function exportToJson(data: Omit<ImportedData, 'analytics'>): string {
  const envelope: ExportEnvelope = {
    _type: 'prismos-export',
    _version: DATA_FORMAT,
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

/** Where in the data a problem is: "project “Trial grade”: financials.devCost". */
export function placeOf(file: Record<string, unknown>, path: readonly PropertyKey[]): string {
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
 * Parse and validate a PrismOS JSON export string (DATA_FORMAT down to 1.0.0). An older
 * file keeps gate decisions inside its projects (`gateDecisions`); they come
 * back as gate reviews. An older post-launch review gets its review type
 * (`withReviewType`).
 *
 * Returns the validated payload with notes on what it leaves out, or why the file cannot be
 * imported, to follow "<file> was not imported: ". A file of a newer format is refused: its parts
 * this version does not know would be lost. Never throws.
 */
export function importFromJson(json: string): { data: ImportedData; notes: string[] } | { error: string } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return NOT_AN_EXPORT;
  }

  const header = HeaderSchema.safeParse(parsed);
  if (!header.success || !isObject(parsed)) return NOT_AN_EXPORT;
  if (isNewerFormat(header.data._version)) {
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
  // An older file keeps its OKRs in the portfolio settings: they become objectives, ids kept.
  let { portfolio, objectives } = data;
  if (portfolio?.settings.okrs) {
    const { okrs, ...settings } = portfolio.settings;
    if (objectives.length === 0) objectives = objectivesFromLegacyOkrs(okrs, portfolio.id, exportedAt);
    portfolio = { ...portfolio, settings };
  }
  const { data: whole, dropped } = withoutOrphans({
    ...data,
    portfolio,
    objectives,
    gateReviews: [...data.gateReviews, ...reviewsFromLegacyProjects(legacy.data.projects, data.gateReviews)],
    postLaunchReviews: data.postLaunchReviews.map((review) => withReviewType(review, completed)),
  });
  const [misfit] = misfits(whole);
  if (misfit) return { error: `${placeOf(whole, misfit.path)} ${misfit.message}.` };
  const notes =
    dropped === 0
      ? []
      : [dropped === 1 ? '1 review or scorecard is left out: its project is not in the file.' : `${dropped} reviews and scorecards are left out: their projects are not in the file.`];
  return { data: whole, notes };
}
