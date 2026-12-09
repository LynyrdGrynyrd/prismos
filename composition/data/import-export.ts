/**
 * PrismOS import/export utilities.
 *
 * Supports:
 * - Full portfolio state export/import as JSON (projects + ideas + portfolio settings)
 * - Flat project table export as CSV (project metadata + PRISM scores + ECV)
 *
 * All reads are validated with Zod safeParse. Malformed JSON and schema violations
 * return null rather than throwing.
 *
 * @see modules/projects/model/prism-project.ts
 * @see modules/ideas/model/idea-model.ts
 * @see modules/portfolio/model/prism-portfolio.ts
 */

import { z } from 'zod';
import { PrismProjectSchema, QualificationStageSchema } from '@/modules/projects/model/prism-project';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

// ---------------------------------------------------------------------------
// JSON export schema
// ---------------------------------------------------------------------------

const ExportEnvelopeSchema = z.object({
  /** Identifies this as a PrismOS export for forward-compat detection. */
  _type: z.literal('prismos-export'),
  /** Semver-style schema version. Increment when the shape changes. */
  _version: z.string(),
  /** ISO 8601 timestamp when the export was created. */
  exportedAt: z.string(),
  projects: z.array(PrismProjectSchema),
  ideas: z.array(IdeaModelSchema),
  portfolio: PortfolioSchema.nullable(),
});

type ExportEnvelope = z.infer<typeof ExportEnvelopeSchema>;

const EXPORT_VERSION = '1.0.0';

// ---------------------------------------------------------------------------
// JSON export
// ---------------------------------------------------------------------------

/**
 * Serialise the full portfolio state to a JSON string.
 *
 * The output is an `ExportEnvelope` object. PRISM evaluations and gate
 * decisions are embedded inside each `PrismProject` — no separate arrays
 * are needed because they are nested on the project entity.
 */
export function exportToJson(
  projects: PrismProject[],
  ideas: IdeaModel[],
  portfolio: Portfolio | null,
): string {
  const envelope: ExportEnvelope = {
    _type: 'prismos-export',
    _version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    projects,
    ideas,
    portfolio,
  };
  return JSON.stringify(envelope, null, 2);
}

// ---------------------------------------------------------------------------
// JSON import
// ---------------------------------------------------------------------------

/**
 * Parse and validate a PrismOS JSON export string.
 *
 * Returns the validated payload or `null` if the input is malformed JSON,
 * fails Zod validation, or is not a recognised PrismOS export envelope.
 * Never throws.
 */
export function importFromJson(
  json: string,
): { projects: PrismProject[]; ideas: IdeaModel[]; portfolio: Portfolio | null } | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }

  const result = ExportEnvelopeSchema.safeParse(parsed);
  if (!result.success) {
    return null;
  }

  return {
    projects: result.data.projects,
    ideas: result.data.ideas,
    portfolio: result.data.portfolio,
  };
}

// ---------------------------------------------------------------------------
// CSV export helpers
// ---------------------------------------------------------------------------

/**
 * One CSV cell (RFC 4180). A string that a spreadsheet would read as a formula
 * (OWASP's list: = + - @ tab, carriage return) gets a leading apostrophe; numbers
 * are safe. Then any cell holding a comma, quote or line break is quoted.
 */
function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

/** Join an array of cells into a CSV row. */
function csvRow(cells: (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(',');
}

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

/**
 * Export a flat project table as CSV.
 *
 * One row per project. Columns:
 *   id, name, stage, gateNumber, innovationType, status, trl, processVariant,
 *   trackType, lead, sponsor, latestPrismScore, latestPs, ecv, productivityIndex,
 *   resourcesRemaining, resourcesRemainingUnit, tags, createdAt, updatedAt,
 *   then mrl, scaleUpStage, endMarkets, sustainability, okrIds,
 *   qualificationCustomers, qualificationFurthestStage, trialsLogged, trialsPassed,
 *   nextGateDate, targetLaunchDate, actualLaunchDate
 *
 * Values are raw: codes, not labels ("business-case", "packaging"), unformatted
 * numbers, ISO dates. A list (tags, end markets, sustainability, OKR ids) is one
 * cell joined with ";". An unset value is an empty cell; a count is 0.
 *
 * `latestPrismScore` and `latestPs` are taken from the most recent PRISM evaluation
 * (by `updatedAt` descending). Empty if no evaluations exist.
 *
 * ECV and PI come from `project.financials` (pre-calculated by the store slice).
 */
export function exportProjectsToCsv(projects: PrismProject[]): string {
  const HEADERS = [
    'id',
    'name',
    'stage',
    'gateNumber',
    'innovationType',
    'status',
    'trl',
    'processVariant',
    'trackType',
    'lead',
    'sponsor',
    'latestPrismScore',
    'latestPs',
    'ecv',
    'productivityIndex',
    'resourcesRemaining',
    'resourcesRemainingUnit',
    'tags',
    'createdAt',
    'updatedAt',
    'mrl',
    'scaleUpStage',
    'endMarkets',
    'sustainability',
    'okrIds',
    'qualificationCustomers',
    'qualificationFurthestStage',
    'trialsLogged',
    'trialsPassed',
    'nextGateDate',
    'targetLaunchDate',
    'actualLaunchDate',
  ];
  const stageOrder: readonly string[] = QualificationStageSchema.options;

  const rows: string[] = [csvRow(HEADERS)];

  for (const project of projects) {
    // Find the most recent PRISM evaluation
    const sortedEvals = [...project.prismEvaluations].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const latestEval = sortedEvals[0];
    const qualifications = project.customerQualifications ?? [];
    const trials = qualifications.flatMap((q) => q.trials);
    const furthest = qualifications.reduce<string | undefined>(
      (best, q) => (best === undefined || stageOrder.indexOf(q.stage) > stageOrder.indexOf(best) ? q.stage : best),
      undefined,
    );

    rows.push(
      csvRow([
        project.id,
        project.name,
        project.stage,
        project.gateNumber,
        project.innovationType,
        project.status,
        project.trl,
        project.processVariant,
        project.trackType,
        project.lead,
        project.sponsor,
        latestEval?.calculations.totalScore ?? '',
        latestEval?.calculations.ps ?? '',
        project.financials.ecv ?? '',
        project.financials.productivityIndex ?? '',
        project.financials.resourcesRemaining,
        project.financials.resourcesRemainingUnit,
        (project.tags ?? []).join(';'),
        project.createdAt,
        project.updatedAt,
        project.mrl,
        project.scaleUpStage,
        (project.endMarkets ?? []).join(';'),
        (project.sustainability ?? []).join(';'),
        (project.okrIds ?? []).join(';'),
        qualifications.length,
        furthest,
        trials.length,
        trials.filter((t) => t.result === 'pass').length,
        project.nextGateDate,
        project.targetLaunchDate,
        project.actualLaunchDate,
      ]),
    );
  }

  return rows.join('\n');
}
