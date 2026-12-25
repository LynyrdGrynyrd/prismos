/**
 * CSV import for PrismOS projects.
 * Reads the CSV template, or any spreadsheet with some of its columns, into PrismProject objects,
 * or every cell it cannot read. Blank cells take defaults; a filled one never does.
 * No external dependencies: a hand-rolled RFC 4180 parser.
 */

import { EVEN_PROBABILITIES, PROJECT_NAME_MAX, capProjectName, isActiveProject, missingCosts, newFinancials, newProject, noEcvReason, type PrismProject } from '@/modules/projects/model';
import {
  StageGateStageSchema,
  PrismProjectSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
} from '@/modules/projects/model/prism-project';
import { openingGate } from '@/modules/projects/model/stage-gate-map';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// CSV parser (RFC 4180: quoted commas, doubled quotes and line breaks)
// ---------------------------------------------------------------------------

/** What parts the cells: a comma, or the semicolon or tab a spreadsheet writes where a comma is the decimal mark. */
type Separator = ',' | ';' | '\t';

/** The separator the file declares (Excel's `sep=;` line), else the one its first line holds most of. */
function findSeparator(text: string): { separator: Separator; body: string } {
  const [declaration, declared] = /^sep=([,;\t])\r?\n/.exec(text) ?? [];
  if (declaration !== undefined) return { separator: declared as Separator, body: text.slice(declaration.length) };
  const firstLine = (/\S.*/.exec(text)?.[0] ?? '').replace(/"[^"]*"/g, '');
  const count = (separator: string) => firstLine.split(separator).length;
  const separator = ([',', ';', '\t'] as const).toSorted((a, b) => count(b) - count(a))[0]!;
  return { separator, body: text };
}

function parseCsv(text: string, separator: Separator): string[][] {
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
    else if (char === separator) {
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
// Template columns (public/prismos-import-template.csv), read by header name in any order and case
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
  'start_date',
  'next_gate_date',
  'target_launch_date',
] as const;
type Column = (typeof COLUMNS)[number];

const DATE_COLUMNS = ['start_date', 'next_gate_date', 'target_launch_date'] as const;
const PROBABILITY_COLUMNS = ['prob_development', 'prob_commercial_success', 'prob_validation', 'prob_feasibility'] as const;
const COST_COLUMNS = [
  ['devCost', 'development_cost'],
  ['validationCost', 'validation_cost'],
  ['commercializationCost', 'commercialization_cost'],
  ['feasibilityCost', 'feasibility_cost'],
] as const;
const AMOUNT_COLUMNS = ['payoff_pv', 'development_cost', 'validation_cost', 'commercialization_cost', 'feasibility_cost'] as const;

/** "On Hold", "on_hold" and "ON-HOLD" are all on-hold, and "Payoff PV" is payoff_pv. */
const bare = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '');

/** Other names a header may have: plain ones, and what the first template called three of its columns. */
const OTHER_NAMES: Record<string, Column> = {
  project: 'name',
  projectname: 'name',
  expectedrevenue: 'payoff_pv',
  probtechnicalsuccess: 'prob_development',
  probmarketvalidation: 'prob_validation',
};
/** The first template's development column held Pt = Pd × Pv. */
const TECHNICAL_SUCCESS = 'probtechnicalsuccess';
const OLD_NAME_NOTES: Record<string, string> = {
  expectedrevenue: 'expected_revenue is read as the payoff: the present value of what the project earns, not its sales.',
  [TECHNICAL_SUCCESS]: 'prob_technical_success is read as Pt, development times validation. Development success is Pt divided by prob_market_validation.',
  resourcesremaining: 'resources_remaining is not read: PrismOS works it out from the costs still ahead.',
};
const columnFor = (header: string): Column | undefined =>
  COLUMNS.find((column) => bare(column) === bare(header)) ?? OTHER_NAMES[bare(header)];

/**
 * A number from a semicolon file, whose decimal mark is a comma, as the parsers below expect it. Null
 * for one such as "1,234" that reads two ways, a thousand times apart.
 */
function withDecimalPoint(text: string): string | null {
  const commas = text.split(',').length - 1;
  if (commas === 0) return /^\D*[1-9]\d{0,2}(\.\d{3})+\D*$/.test(text) ? text.replaceAll('.', '') : text;
  if (commas > 1 || text.lastIndexOf('.') > text.indexOf(',')) return text;
  if (!text.includes('.') && /[1-9]\d{0,2},\d{3}\D*$/.test(text) && !/^\D*0/.test(text)) return null;
  return text.replaceAll('.', '').replace(',', '.');
}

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

const SLASHED_DATE = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/;
type DateOrder = 'month' | 'day';

/** Which part a file writes first, with the date that shows it: 1/20/2027 can only be January 20. Null when none does, or two disagree. */
function dateOrder(texts: readonly string[]): { first: DateOrder; shownBy: string } | null {
  const shows = (first: DateOrder) =>
    texts.find((text) => {
      const [, a, b] = SLASHED_DATE.exec(text) ?? [];
      return first === 'month' ? Number(a) <= 12 && Number(b) > 12 : Number(a) > 12 && Number(b) <= 12;
    });
  const [month, day] = [shows('month'), shows('day')];
  if (month !== undefined && day === undefined) return { first: 'month', shownBy: month };
  if (day !== undefined && month === undefined) return { first: 'day', shownBy: day };
  return null;
}

/**
 * A date as a spreadsheet writes it, as YYYY-MM-DD. The day and the month of 3/4/2027 depend on who wrote
 * it, so it is 'ambiguous' until the file's `first` part is known; null when the text is no date.
 */
function parseDate(text: string, order: DateOrder | undefined): string | 'ambiguous' | null {
  const [, year, month, day] = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(text) ?? [];
  if (year !== undefined) return isoDate(Number(year), Number(month), Number(day));
  const [, first, second, last] = SLASHED_DATE.exec(text) ?? [];
  if (first === undefined) return null;
  const [a, b, y] = [Number(first), Number(second), Number(last)];
  if (a <= 12 && b <= 12 && a !== b && order === undefined) return 'ambiguous';
  return a > 12 || (order === 'day' && b <= 12) ? isoDate(y, b, a) : isoDate(y, a, b);
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.toISOString().slice(0, 10) : null;
}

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
 * Parse a CSV with some or all of the columns of prismos-import-template.csv into PrismProject objects.
 * Columns are found by header name, in any order and case; only the name is required, and the notes say
 * which columns were not in the file and which were not read.
 * The CSV export of older versions (it has `id` and `ecv`) is refused: JSON is the restore path.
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
  const { separator, body } = findSeparator(csvText.replace(/^\uFEFF/, ''));
  const rows = parseCsv(body, separator);
  const headerIndex = rows.findIndex((row) => !isBlank(row));
  const header = rows[headerIndex]?.map((name) => name.trim());
  if (!header) return noProjects;
  if (header.includes('id') && header.includes('ecv')) {
    return { error: 'This is an export file. Use Import JSON to restore.' };
  }
  /** Where each column is; the first of two with one name. */
  const at = new Map<Column, number>();
  for (const [index, name] of header.entries()) {
    const column = columnFor(name);
    if (column !== undefined && !at.has(column)) at.set(column, index);
  }
  if (!at.has('name')) return { error: 'The file has no "name" column. The template shows the columns an import reads.' };
  /** A column by the name the file gives it. */
  const named = (column: string) => header[at.get(column as Column) ?? -1] ?? column;
  const holdsPt = bare(named('prob_development')) === TECHNICAL_SUCCESS;

  const notRead = header.filter((name, index) => name !== '' && !(bare(name) in OLD_NAME_NOTES) && at.get(columnFor(name) ?? 'name') !== index);
  const notThere = COLUMNS.filter((column) => !at.has(column) && column !== 'gate_number' && !DATE_COLUMNS.some((date) => date === column));

  const dates = rows.slice(headerIndex + 1).flatMap((row) => DATE_COLUMNS.map((column) => (row[at.get(column) ?? -1] ?? '').trim()));
  const order = dateOrder(dates);

  const now = new Date().toISOString();
  const projects: PrismProject[] = [];
  const notes = [
    ...(notRead.length > 0 ? [`Not read: ${notRead.join(', ')}.`] : []),
    ...(notThere.length > 0 ? [`Not in the file, so left blank or at the default: ${notThere.join(', ')}.`] : []),
    ...header.flatMap((name) => OLD_NAME_NOTES[bare(name)] ?? []),
    ...(order && dates.some((text) => parseDate(text, undefined) === 'ambiguous') ? [`Dates are read ${order.first} first, as ${order.shownBy} shows.`] : []),
  ];
  const problems: CsvProblem[] = [];

  for (const [index, row] of rows.entries()) {
    if (index <= headerIndex || isBlank(row)) continue;
    const rowNumber = index + 1;
    // Trimmed cell, without the apostrophe a CSV export puts before a formula character.
    const cell = (column: Column): string => {
      const value = (row[at.get(column) ?? -1] ?? '').trim();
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
      problems.push({ row: rowNumber, project: name, column: named(column), problem });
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

    /** A number cell with a decimal point; a value that reads two ways is reported and is null. */
    const numberText = (column: Column): string | null => {
      const text = cell(column);
      const read = separator === ';' ? withDecimalPoint(text) : text;
      if (read === null) report(column, `“${text}” could be ${text.replace(',', '')} or ${text.replace(',', '.')}. Write it without a separator.`);
      return read;
    };
    const amount = (column: (typeof AMOUNT_COLUMNS)[number]): number | null => {
      const text = numberText(column);
      if (text === null || text === '') return null;
      const value = parseAmount(text);
      if (value === null) report(column, `“${text}” is not an amount.`);
      else if (value < 0) report(column, `“${text}” is below 0.`);
      return value;
    };
    const payoff = amount('payoff_pv');
    const costs = COST_COLUMNS.map(([field, column]) => [field, amount(column)] as const);
    const zeroCosts = costs.flatMap(([field, cost]) => (cost === 0 ? [field] : []));

    const probability = (column: (typeof PROBABILITY_COLUMNS)[number], fallback: number): number => {
      const text = numberText(column);
      if (text === null || text === '') return fallback;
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
    if (holdsPt && cell('prob_development') !== '') {
      const [pt, pv] = [probabilities.probabilityDevelopmentSuccess, probabilities.probabilityValidationSuccess];
      if (cell('prob_validation') === '') report('prob_validation', 'prob_technical_success needs it: technical success is development times validation.');
      else if (pt > pv) report('prob_development', `“${cell('prob_development')}” is above ${named('prob_validation')}, which is one of its two parts.`);
      else if (pv > 0) probabilities.probabilityDevelopmentSuccess = pt / pv;
    }

    const date = (column: (typeof DATE_COLUMNS)[number]): string | undefined => {
      const text = cell(column);
      if (text === '') return undefined;
      const value = parseDate(text, order?.first);
      if (value === 'ambiguous') report(column, `“${text}” could be two dates. Write it as YYYY-MM-DD.`);
      else if (value === null) report(column, `“${text}” is not a date. Write it as YYYY-MM-DD.`);
      else if (!hasLikelyYear(value)) report(column, `“${text}”: ${YEAR_ERROR.toLowerCase()}.`);
      return value ?? undefined;
    };
    const [startDate, nextGateDate, targetLaunchDate] = [date('start_date'), date('next_gate_date'), date('target_launch_date')];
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
        ...(startDate === undefined ? {} : { startDate }),
        ...(nextGateDate === undefined ? {} : { nextGateDate }),
        ...(targetLaunchDate === undefined ? {} : { targetLaunchDate }),
        vocEvidenceNotes: '',
        financials: {
          ...newFinancials(discountRate, probabilities),
          ...Object.fromEntries(costs.map(([field, cost]) => [field, cost ?? 0])),
          // A 0 in the file is an estimate; a blank cell is none.
          ...(zeroCosts.length > 0 && { zeroCosts }),
          cashFlows: payoff ? [{ year: 0, amount: payoff }] : [],
          pv: payoff ?? 0,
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
  const uncosted = projects.filter((project) => isActiveProject(project) && noEcvReason(project) === null && missingCosts(project) !== null).map(({ name }) => name);
  if (uncosted.length > 0) {
    const more = uncosted.length > 3 ? ` and ${uncosted.length - 3} more` : '';
    notes.push(`A cost still ahead is blank, so there is no rank for ${uncosted.slice(0, 3).join(', ')}${more}.`);
  }
  return projects.length > 0 ? { projects, notes } : noProjects;
}
