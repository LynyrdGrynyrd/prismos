/**
 * CSV import for PrismOS projects.
 * Parses the standard CSV template and returns PrismProject objects, or every cell it cannot
 * read. Blank cells take defaults; a filled one never does.
 * No external dependencies: a hand-rolled RFC 4180 parser.
 */

import { EVEN_PROBABILITIES, PROJECT_NAME_MAX, capProjectName, newFinancials, newProject, type PrismProject } from '@/modules/projects/model';
import {
  StageGateStageSchema,
  PrismProjectSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
} from '@/modules/projects/model/prism-project';
import { openingGate } from '@/modules/projects/model/stage-gate-map';

// ---------------------------------------------------------------------------
// CSV parser (RFC 4180: quoted commas, doubled quotes and line breaks)
// ---------------------------------------------------------------------------

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text.charAt(i + 1) === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true; // only a cell's first character opens a quoted cell
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text.charAt(i + 1) === '\n') i++;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += char;
  }
  rows.push([...row, cell]);
  return rows;
}

const isBlank = (row: readonly string[]) => row.every((cell) => cell.trim() === '');

// ---------------------------------------------------------------------------
// Template columns (public/prismos-import-template.csv), read by header name
// ---------------------------------------------------------------------------

const COLUMNS = [
  'name',
  'description',
  'stage',
  'gate_number',
  'status',
  'innovation_type',
  'trl',
  'sponsor',
  'lead',
  'payoff_pv',
  'development_cost',
  'validation_cost',
  'commercialization_cost',
  'feasibility_cost',
  'prob_development',
  'prob_commercial_success',
  'prob_validation',
  'prob_feasibility',
] as const;

const PROBABILITY_COLUMNS = ['prob_development', 'prob_commercial_success', 'prob_validation', 'prob_feasibility'] as const;
const AMOUNT_COLUMNS = ['payoff_pv', 'development_cost', 'validation_cost', 'commercialization_cost', 'feasibility_cost'] as const;

/** What the first template called three of its columns. A file with an old name is read, with a note where the name misled. */
const OLD_NAMES: Partial<Record<(typeof COLUMNS)[number], string>> = {
  payoff_pv: 'expected_revenue',
  prob_development: 'prob_technical_success',
  prob_validation: 'prob_market_validation',
};
const OLD_NAME_NOTES: Record<string, string> = {
  expected_revenue: 'expected_revenue is read as the payoff: the present value of what the project earns, not its sales.',
  prob_technical_success: 'prob_technical_success is read as Pt, development times validation. Development success is Pt divided by prob_market_validation.',
  resources_remaining: 'resources_remaining is not read: PrismOS works it out from the costs still ahead.',
};

const AMOUNT = /^(\d+|\d{1,3}(,\d{3})+|\d{1,3}(\s\d{3})+)?(\.\d+)?(e[+-]?\d+)?$/i;

/** An amount as Excel writes it: $1,234.50, 1 234, (1,234) for a negative, "$ -" for zero. Null when it is not one. */
function parseAmount(text: string): number | null {
  const inParentheses = /^\$?\s*\((.+)\)$/.exec(text)?.[1];
  const [sign, digits = ''] = /^\$?\s*(-?)\s*\$?\s*(.*)$/.exec(inParentheses ?? text)?.slice(1) ?? [];
  if (sign && digits === '' && inParentheses === undefined) return 0;
  if (!/^\.?\d/.test(digits) || !AMOUNT.test(digits)) return null;
  const amount = Number(digits.replace(/[,\s]/g, ''));
  if (!Number.isFinite(amount)) return null;
  return amount !== 0 && (sign || inParentheses !== undefined) ? -amount : amount;
}

/** A probability as a number from 0 to 1 or a percentage. Null when it is neither. */
function parseProbability(text: string): number | null {
  const [, digits, percent] = /^(\d+(?:\.\d+)?|\.\d+)\s*(%?)$/.exec(text) ?? [];
  if (digits === undefined) return null;
  const probability = percent ? Number(digits) / 100 : Number(digits);
  return probability <= 1 ? probability : null;
}

/** "On Hold", "on_hold" and "ON-HOLD" are all on-hold. */
const bare = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '');

/** A cell the import cannot read, by the row number a spreadsheet shows. */
export interface CsvProblem {
  row: number;
  project: string;
  column: string;
  problem: string;
}

export type CsvImport =
  /** The projects, and what the import changes or leaves out, to show before it is confirmed. */
  | { projects: PrismProject[]; notes: string[] }
  /** Every cell that has to be fixed first. */
  | { problems: CsvProblem[] }
  /** The file as a whole cannot be read. */
  | { error: string };

/**
 * Parse a CSV in the prismos-import-template.csv layout into PrismProject objects.
 * Columns are found by header name, in any order; all template columns are required.
 * A PrismOS export CSV (it has `id` and `ecv`) is refused: JSON is the restore path.
 *
 * A row without a name is skipped, with a note. A blank cell takes its default; a value that
 * cannot be read is a problem, and all of them are returned at once. `payoff_pv` becomes a year-0
 * cash flow, so the PV derived on load equals it.
 *
 * @param csvText  Raw CSV text from a file read.
 * @param portfolioId  The current portfolio ID to assign imported projects to.
 * @param discountRate  The portfolio's default discount rate (0-1), which the CSV has no column for.
 */
export function importProjectsFromCsv(csvText: string, portfolioId: string, discountRate: number): CsvImport {
  const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };
  const rows = parseCsv(csvText.replace(/^\uFEFF/, ''));
  const headerIndex = rows.findIndex((row) => !isBlank(row));
  const header = rows[headerIndex];
  if (!header) return noProjects;
  const names = header.map((h) => h.trim());
  if (names.includes('id') && names.includes('ecv')) {
    return { error: 'This is an export file. Use Import JSON to restore.' };
  }
  /** Where a column is, under its name or the one the first template gave it; -1 when it is not there. */
  const at = (column: (typeof COLUMNS)[number]): number => {
    const index = names.indexOf(column);
    const old = OLD_NAMES[column];
    return index === -1 && old !== undefined ? names.indexOf(old) : index;
  };
  const missing = COLUMNS.filter((column) => at(column) === -1);
  if (missing.length > 0) return { error: `Missing columns: ${missing.join(', ')}.` };

  const now = new Date().toISOString();
  const projects: PrismProject[] = [];
  const notes = names.flatMap((name) => OLD_NAME_NOTES[name] ?? []);
  const problems: CsvProblem[] = [];

  for (const [index, row] of rows.entries()) {
    if (index <= headerIndex || isBlank(row)) continue;
    const rowNumber = index + 1;
    // Trimmed cell, without the apostrophe a CSV export puts before a formula character.
    const cell = (column: (typeof COLUMNS)[number]): string => {
      const value = (row[at(column)] ?? '').trim();
      return /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
    };

    const fullName = cell('name');
    if (!fullName) {
      notes.push(`Row ${rowNumber} has no name, so it is skipped.`);
      continue;
    }
    const name = capProjectName(fullName);
    if (name !== fullName) notes.push(`Row ${rowNumber}: the name is cut to ${PROJECT_NAME_MAX} characters.`);

    const report = (column: string, problem: string): void => {
      // By the name the file gives the column.
      const old = OLD_NAMES[column as (typeof COLUMNS)[number]];
      problems.push({ row: rowNumber, project: name, column: old !== undefined && !names.includes(column) ? old : column, problem });
    };

    /** An enum cell's value, however it is written; blank takes the default. */
    function choice<T extends string>(column: 'stage' | 'status' | 'innovation_type', options: readonly T[], fallback: T): T {
      const text = cell(column);
      if (text === '') return fallback;
      const match = options.find((option) => bare(option) === bare(text));
      if (match === undefined) report(column, `“${text}” is not one of ${options.join(', ')}.`);
      return match ?? fallback;
    }
    const stage = choice('stage', StageGateStageSchema.options, 'discovery');
    // The gate picks the ECV formula, so it must be the one that opens the stage; blank takes that one.
    const gateNumber = openingGate('full', stage);
    const gate = cell('gate_number');
    const stageRead = problems.at(-1)?.row !== rowNumber;
    if (gate !== '' && stageRead && Number(gate) !== gateNumber) {
      report('gate_number', `Gate “${gate}” does not open the ${stage} stage; Gate ${gateNumber} does.`);
    }
    const status = choice('status', PrismProjectStatusSchema.options, 'active');
    const innovationType = choice('innovation_type', InnovationTypeSchema.options, 'incremental');

    // Blank stays unset: a level nobody gave would read as a claim.
    const trl = cell('trl') === '' ? undefined : Number(cell('trl'));
    if (trl !== undefined && (!Number.isInteger(trl) || trl < 1 || trl > 9)) report('trl', `“${cell('trl')}” is not a whole number from 1 to 9.`);

    const amount = (column: (typeof AMOUNT_COLUMNS)[number]): number => {
      const text = cell(column);
      if (text === '') return 0;
      const value = parseAmount(text);
      if (value === null) report(column, `“${text}” is not an amount.`);
      else if (value < 0) report(column, `“${text}” is below 0.`);
      return value ?? 0;
    };
    const payoff = amount('payoff_pv');
    const costs = {
      devCost: amount('development_cost'),
      validationCost: amount('validation_cost'),
      commercializationCost: amount('commercialization_cost'),
      feasibilityCost: amount('feasibility_cost'),
    };

    const probability = (column: (typeof PROBABILITY_COLUMNS)[number], fallback: number): number => {
      const text = cell(column);
      if (text === '') return fallback;
      const value = parseProbability(text);
      if (value === null) report(column, `“${text}” is not a probability from 0 to 1, or 0% to 100%.`);
      return value ?? fallback;
    };
    const probabilities = {
      probabilityDevelopmentSuccess: probability('prob_development', EVEN_PROBABILITIES.probabilityDevelopmentSuccess),
      probabilityCommercialSuccess: probability('prob_commercial_success', EVEN_PROBABILITIES.probabilityCommercialSuccess),
      probabilityValidationSuccess: probability('prob_validation', EVEN_PROBABILITIES.probabilityValidationSuccess),
      probabilityFeasibilitySuccess: probability('prob_feasibility', EVEN_PROBABILITIES.probabilityFeasibilitySuccess),
    };
    // The old column holds Pt = Pd × Pv, so Pd takes both.
    if (!names.includes('prob_development') && cell('prob_development') !== '') {
      const [pt, pv] = [probabilities.probabilityDevelopmentSuccess, probabilities.probabilityValidationSuccess];
      if (cell('prob_validation') === '') report('prob_market_validation', 'prob_technical_success needs it: technical success is development times validation.');
      else if (pt > pv) report('prob_technical_success', `“${cell('prob_development')}” is above prob_market_validation, which is one of its two parts.`);
      else if (pv > 0) probabilities.probabilityDevelopmentSuccess = pt / pv;
    }
    if (problems.at(-1)?.row === rowNumber) continue;

    const lead = cell('lead');
    const teamMembers = lead
      ? [{ id: crypto.randomUUID(), name: lead, role: 'Project Lead', allocationPercent: 100 }]
      : [];

    const project = newProject(
      {
        id: crypto.randomUUID(),
        portfolioId,
        name,
        description: cell('description'),
        stage,
        gateNumber,
        status,
        innovationType,
        ...(trl !== undefined && { trl }),
        processVariant: 'full',
        trackType: 'commercial',
        sponsor: cell('sponsor'),
        lead,
        teamMembers,
        vocEvidenceNotes: '',
        financials: {
          ...newFinancials(discountRate, probabilities),
          ...costs,
          cashFlows: payoff ? [{ year: 0, amount: payoff }] : [],
          pv: payoff,
          // Probabilities the file gives are entered estimates; blank ones are the defaults.
          ...(PROBABILITY_COLUMNS.some((column) => cell(column)) ? { probabilitiesSetAt: now } : {}),
        },
      },
      now,
    );

    const parsed = PrismProjectSchema.safeParse(project);
    if (parsed.success) projects.push(parsed.data);
    else report(parsed.error.issues[0]?.path.join('.') ?? '', 'The value is not valid.');
  }

  if (problems.length > 0) return { problems };
  return projects.length > 0 ? { projects, notes } : noProjects;
}
