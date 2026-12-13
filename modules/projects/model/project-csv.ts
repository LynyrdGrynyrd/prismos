/**
 * Flat project table as CSV: project metadata, PRISM scores and ECV, one row per project.
 */

import { currentEvaluation } from './prism-evaluation';
import { QualificationStageSchema } from './prism-project';
import type { PrismProject } from './prism-project';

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
 *   then mrl, scaleUpStage, endMarkets, sustainability, okrIds, keyResultIds,
 *   qualificationCustomers, qualificationFurthestStage, trialsLogged, trialsPassed,
 *   nextGateDate, targetLaunchDate, actualLaunchDate, lcaStatus
 *
 * Values are raw: codes, not labels ("business-case", "packaging"), unformatted
 * numbers, ISO dates. A list (tags, end markets, sustainability, OKR and key-result ids) is one
 * cell joined with ";". An unset value is an empty cell; a count is 0.
 *
 * `latestPrismScore` and `latestPs` come from the current PRISM evaluation (`currentEvaluation`:
 * the latest, none for an AI-adoption project). Empty without one, or until it is complete.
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
    'keyResultIds',
    'qualificationCustomers',
    'qualificationFurthestStage',
    'trialsLogged',
    'trialsPassed',
    'nextGateDate',
    'targetLaunchDate',
    'actualLaunchDate',
    'lcaStatus',
  ];
  const stageOrder: readonly string[] = QualificationStageSchema.options;

  const rows: string[] = [csvRow(HEADERS)];

  for (const project of projects) {
    const latestEval = currentEvaluation(project);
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
        (project.keyResultIds ?? []).join(';'),
        qualifications.length,
        furthest,
        trials.length,
        trials.filter((t) => t.result === 'pass').length,
        project.nextGateDate,
        project.targetLaunchDate,
        project.actualLaunchDate,
        project.lcaStatus,
      ]),
    );
  }

  return rows.join('\n');
}
