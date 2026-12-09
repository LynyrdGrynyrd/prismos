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
 * @see types/prism-project.ts
 * @see types/idea-model.ts
 * @see types/prism-portfolio.ts
 */

import { z } from 'zod';
import { PrismProjectSchema } from '@/types/prism-project';
import type { PrismProject } from '@/types/prism-project';
import { IdeaModelSchema } from '@/types/idea-model';
import type { IdeaModel } from '@/types/idea-model';
import { PortfolioSchema } from '@/types/prism-portfolio';
import type { Portfolio } from '@/types/prism-portfolio';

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

/** Escape a CSV cell value — wrap in double-quotes and escape interior quotes. */
function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Guard against Excel/Sheets formula injection for string values
  // Numbers are safe — only prefix-guard string inputs
  if (typeof value === 'string' && /^[=+\-@]/.test(str)) {
    return `'${str}`;
  }
  // Wrap in quotes if the cell contains a comma, newline, or double-quote
  if (str.includes(',') || str.includes('\n') || str.includes('"')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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
 *   resourcesRemaining, resourcesRemainingUnit, tags, createdAt, updatedAt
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
  ];

  const rows: string[] = [csvRow(HEADERS)];

  for (const project of projects) {
    // Find the most recent PRISM evaluation
    const sortedEvals = [...project.prismEvaluations].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const latestEval = sortedEvals[0];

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
      ]),
    );
  }

  return rows.join('\n');
}
