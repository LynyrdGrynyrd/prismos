/**
 * Flat project table as CSV: one row per project, the import template's columns first, then what
 * PrismOS works out from them.
 */

import { enteredCost } from '@/modules/financials/model';
import { chancesUntouched } from './new-project';
import { currentEvaluation } from './prism-evaluation';
import { isProductProject } from './project-lifecycle';
import { QualificationStageSchema } from './prism-project';
import type { PrismProject } from './prism-project';

// ---------------------------------------------------------------------------
// CSV export helpers
// ---------------------------------------------------------------------------

type Cell = string | number | null | undefined;

/**
 * One CSV cell (RFC 4180). A string that a spreadsheet would read as a formula
 * (OWASP's list: = + - @ tab, carriage return) gets a leading apostrophe; numbers
 * are safe. Then any cell holding a comma, quote or line break is quoted.
 */
function csvCell(value: Cell): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

/** Join an array of cells into a CSV row. */
function csvRow(cells: Cell[]): string {
  return cells.map(csvCell).join(',');
}

/** `value` to `digits` decimals, still a number: 322400.00000000023 is 322400. Absent stays absent. */
function rounded(value: number | null | undefined, digits: number): number | undefined {
  return value === null || value === undefined ? undefined : Number(value.toFixed(digits));
}

const list = (values: readonly string[] | undefined) => (values ?? []).join(';');

const trials = (project: PrismProject) => (project.customerQualifications ?? []).flatMap((q) => q.trials);

function furthestQualification(project: PrismProject): string | undefined {
  const order: readonly string[] = QualificationStageSchema.options;
  return (project.customerQualifications ?? []).map((q) => q.stage).toSorted((a, b) => order.indexOf(b) - order.indexOf(a))[0];
}

/** A chance as the template takes it, 0 to 1; blank while nobody has entered any, so an import does not make the 50% a new project starts with an estimate. */
const chance = (project: PrismProject, value: number) => (chancesUntouched(project.financials) ? undefined : rounded(value, 4));

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

/** The columns of public/prismos-import-template.csv, by its names, so a file goes out, is edited and comes back in. */
const INPUTS: readonly [header: string, cell: (project: PrismProject) => Cell][] = [
  ['name', (p) => p.name],
  ['description', (p) => p.description],
  ['stage', (p) => p.stage],
  ['gate_number', (p) => p.gateNumber],
  ['status', (p) => p.status],
  // An AI-adoption project's innovation type is a hidden stored default.
  ['innovation_type', (p) => (isProductProject(p) ? p.innovationType : undefined)],
  ['trl', (p) => p.trl],
  ['sponsor', (p) => p.sponsor],
  ['lead', (p) => p.lead],
  ['payoff_pv', (p) => (p.financials.cashFlows.length === 0 ? undefined : rounded(p.financials.pv, 0))],
  ['feasibility_cost', (p) => rounded(enteredCost(p.financials, 'feasibilityCost'), 2)],
  ['development_cost', (p) => rounded(enteredCost(p.financials, 'devCost'), 2)],
  ['validation_cost', (p) => rounded(enteredCost(p.financials, 'validationCost'), 2)],
  ['commercialization_cost', (p) => rounded(enteredCost(p.financials, 'commercializationCost'), 2)],
  ['prob_feasibility', (p) => chance(p, p.financials.probabilityFeasibilitySuccess)],
  ['prob_development', (p) => chance(p, p.financials.probabilityDevelopmentSuccess)],
  ['prob_validation', (p) => chance(p, p.financials.probabilityValidationSuccess)],
  ['prob_commercial_success', (p) => chance(p, p.financials.probabilityCommercialSuccess)],
  ['start_date', (p) => p.startDate],
  ['next_gate_date', (p) => p.nextGateDate],
  ['target_launch_date', (p) => p.targetLaunchDate],
];

/** The rest, which the import does not read. Numbers have the decimals the screens show. */
const DERIVED: readonly [header: string, cell: (project: PrismProject) => Cell][] = [
  ['ECV', (p) => rounded(p.financials.ecv, 0)],
  ['PI', (p) => rounded(p.financials.productivityIndex, 2)],
  ['Cost still ahead', (p) => rounded(p.financials.resourcesRemaining, 0)],
  ['Cost still ahead in', (p) => p.financials.resourcesRemainingUnit],
  ['PRISM score', (p) => rounded(currentEvaluation(p)?.calculations.totalScore, 1)],
  ['Ps (PRISM estimate) %', (p) => rounded(currentEvaluation(p)?.calculations.ps, 0)],
  ['Process', (p) => p.processVariant],
  ['Track', (p) => p.trackType],
  ['MRL', (p) => p.mrl],
  ['Scale-up stage', (p) => p.scaleUpStage],
  ['End markets', (p) => list(p.endMarkets)],
  ['Sustainability', (p) => list(p.sustainability)],
  ['LCA', (p) => p.lcaStatus],
  ['Objective ids', (p) => list(p.okrIds)],
  ['Key result ids', (p) => list(p.keyResultIds)],
  ['Customers in qualification', (p) => (p.customerQualifications ?? []).length],
  ['Furthest qualification stage', furthestQualification],
  ['Trials logged', (p) => trials(p).length],
  ['Trials passed', (p) => trials(p).filter((t) => t.result === 'pass').length],
  ['Actual launch date', (p) => p.actualLaunchDate],
  ['Kill reason', (p) => p.killReason],
  ['Tags', (p) => list(p.tags)],
  ['Created', (p) => p.createdAt],
  ['Updated', (p) => p.updatedAt],
];

/** What the export writes for a project under `header`, before quoting; undefined when it has no such column. */
export function exportedCell(project: PrismProject, header: string): string | undefined {
  const column = [...INPUTS, ...DERIVED].find(([name]) => name === header);
  return column && String(column[1](project) ?? '');
}

/** The template's cells that differ between two copies of a project, as the export writes them; without `before`, every cell the new one fills. */
export function changedCells(before: PrismProject | undefined, after: PrismProject): { column: string; from: string; to: string }[] {
  return INPUTS.flatMap(([column, cell]) => {
    const [from, to] = [before ? String(cell(before) ?? '') : '', String(cell(after) ?? '')];
    return from === to ? [] : [{ column, from, to }];
  });
}

/**
 * Every project as a CSV table. `INPUTS` are what a user can edit and import again; the import reads neither
 * the money spent nor `DERIVED`. There is no project id: an update finds a project by its name, and a row with a new
 * name, or any row of an import that replaces, is a new full-process commercial project.
 *
 * Choices are codes ("business-case", "packaging"), dates are ISO, and a list is one cell joined with
 * ";". An unset value is an empty cell; a count is 0. The PRISM score and Ps come from the current
 * evaluation, and are empty until it is complete.
 */
export function exportProjectsToCsv(projects: PrismProject[]): string {
  const columns = [...INPUTS, ...DERIVED];
  return [columns.map(([header]) => header), ...projects.map((project) => columns.map(([, cell]) => cell(project)))].map(csvRow).join('\n');
}
