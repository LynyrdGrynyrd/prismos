/**
 * CSV import for PrismOS projects.
 * Reads the CSV template, or any spreadsheet with some of its columns, into PrismProject objects,
 * or every cell it cannot read. A blank cell takes the default, or keeps what is stored in an update;
 * a filled one that cannot be read is reported, never skipped in silence.
 * No external dependencies: a hand-rolled RFC 4180 parser.
 */

import { withCost } from '@/modules/financials/model';
import { EVEN_PROBABILITIES, PROJECT_NAME_MAX, PROCESS_VARIANT_LABELS, capProjectName, chancesUntouched, deriveFinancials, isActiveProject, isProductProject, missingCosts, newFinancials, newProject, noEcvReason, statusRefusal, type PrismProject } from '@/modules/projects/model';
import {
  StageGateStageSchema,
  PrismProjectSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
} from '@/modules/projects/model/prism-project';
import { exportedCell } from '@/modules/projects/model/project-csv';
import { settleProject } from '@/modules/projects/model/project-lifecycle';
import { allowedStageMoves, openingGate, stagesFor } from '@/modules/projects/model/stage-gate-map';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';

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

/** A cell's text, without the apostrophe a CSV export puts before a formula character. */
const clean = (text: string) => text.trim().replace(/^'(?=[=+\-@\t\r])/, '').replace(/\r\n?/g, '\n').trim();

/** Two names that differ only in case, spaces or what the name cap cuts name one project. */
const nameKey = (name: string) => capProjectName(clean(name)).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();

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
const DATE_FIELDS = { start_date: 'startDate', next_gate_date: 'nextGateDate', target_launch_date: 'targetLaunchDate' } as const;
const isDateColumn = (column: string): column is keyof typeof DATE_FIELDS => column in DATE_FIELDS;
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

/** A date cell, and in an update what its project has stored there. */
interface DateCell {
  text: string;
  was: string | undefined;
}

/** Whether a date has no other reading: 1/20/2027 can only be January 20, month first. */
function readsOnlyAs({ text }: DateCell, first: DateOrder): boolean {
  const [, a, b] = SLASHED_DATE.exec(text) ?? [];
  return first === 'month' ? Number(a) <= 12 && Number(b) > 12 : Number(a) > 12 && Number(b) <= 12;
}

/** Whether a date is the stored one when read this way, so nobody has typed over it. */
const isStoredAs = ({ text, was }: DateCell, first: DateOrder): boolean => was !== undefined && parseDate(text, first) === was;

/** Whether a date with two readings, such as 3/4/2027, is the stored one when read this way. */
const isStoredOnlyAs = (date: DateCell, first: DateOrder): boolean => parseDate(date.text, undefined) === 'ambiguous' && isStoredAs(date, first);

/**
 * Which part a file writes first, with the date that shows it. A date nobody has touched settles it, over
 * one typed in the order of another country. Null when no date shows it, or two disagree.
 */
function dateOrder(dates: readonly DateCell[]): { first: DateOrder; shownBy: string } | null {
  const untouched = (date: DateCell, first: DateOrder) => readsOnlyAs(date, first) && isStoredAs(date, first);
  const any = (date: DateCell, first: DateOrder) => readsOnlyAs(date, first) || isStoredOnlyAs(date, first);
  for (const shows of [untouched, any]) {
    const monthFirst = dates.find((date) => shows(date, 'month'));
    const dayFirst = dates.find((date) => shows(date, 'day'));
    if (monthFirst && dayFirst) return null;
    if (monthFirst) return { first: 'month', shownBy: monthFirst.text };
    if (dayFirst) return { first: 'day', shownBy: dayFirst.text };
  }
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

/** 3/4/27 with the year of the stored date, when that ends in 27 too: some spreadsheets write two digits. Any other is left, to be refused. */
function withStoredYear(text: string, was: string | undefined): string {
  const [, dayAndMonth, year] = /^(\d{1,2}[-/.]\d{1,2}[-/.])(\d{2})$/.exec(text) ?? [];
  return dayAndMonth !== undefined && was?.slice(2, 4) === year ? dayAndMonth + was!.slice(0, 4) : text;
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

/** A stored project and what a row makes of it. The list the user confirms is the difference between the two, and the second is what is stored. */
export interface ProjectChange {
  before: PrismProject;
  after: PrismProject;
  /** What the changed cells do not say. */
  warnings: string[];
}

export type CsvImport =
  /** The new projects, the stored ones that change, how many rows change nothing, and what the import reads its own way or leaves out. */
  | { projects: PrismProject[]; changes: ProjectChange[]; unchanged: number; notes: string[] }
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
 * @param stored  To add and update: the projects a row changes, found by name. A blank cell, or one that
 *   still says what the export wrote, keeps what is stored; a row whose name is new is a new project.
 *   Without it every row is a new project.
 */
export function importProjectsFromCsv(csvText: string, portfolioId: string, discountRate: number, stored?: readonly PrismProject[]): CsvImport {
  const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };
  const { separator, body } = findSeparator(csvText.replace(/^\uFEFF/, ''));
  const rows = parseCsv(body, separator);
  const headerIndex = rows.findIndex((row) => !isBlank(row));
  const header = rows[headerIndex]?.map((name) => name.trim());
  if (!header) return noProjects;
  if (header.includes('id') && header.includes('ecv')) {
    return { error: 'This is an export file. Use Replace All with JSON to restore.' };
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
  const cellAt = (row: readonly string[], index: number | undefined) => clean(row[index ?? -1] ?? '');
  const nameIn = (row: readonly string[]) => cellAt(row, at.get('name'));

  const byName = new Map<string, PrismProject[]>();
  for (const project of stored ?? []) {
    const key = nameKey(project.name);
    // Derived anew: a stale stored payoff would read as an edit.
    byName.set(key, [...(byName.get(key) ?? []), { ...project, financials: deriveFinancials(project) }]);
  }
  /** The stored projects a row can mean. */
  const storedAs = (row: readonly string[]) => byName.get(nameKey(nameIn(row))) ?? [];
  const namedRows = rows.slice(headerIndex + 1).filter((row) => nameIn(row) !== '');

  const dates = namedRows.flatMap((row) => {
    const [project] = storedAs(row);
    return DATE_COLUMNS.map((column) => {
      const was = project?.[DATE_FIELDS[column]];
      return { text: withStoredYear(cellAt(row, at.get(column)), was), was };
    });
  });
  const order = dateOrder(dates);

  /** Whether a cell the import does not read holds anything but what the export wrote there, as is or as a spreadsheet rewrites it. */
  const isUnreadEdit = (row: readonly string[], index: number): boolean => {
    const text = cellAt(row, index);
    if (text === '') return false;
    const [project] = storedAs(row);
    const exported = project && exportedCell(project, header[index]!);
    if (exported === undefined) return true;
    return ![text, withDecimalPoint(text), parseDate(text, order?.first)].includes(clean(exported));
  };
  const readIndexes = new Set(at.values());
  const notRead = header.filter((name, index) => {
    if (name === '' || readIndexes.has(index) || bare(name) in OLD_NAME_NOTES) return false;
    return !stored || namedRows.some((row) => isUnreadEdit(row, index));
  });
  const addsProjects = namedRows.some((row) => storedAs(row).length === 0);
  const notThere = COLUMNS.filter((column) => !at.has(column) && column !== 'gate_number' && !DATE_COLUMNS.some((date) => date === column));

  const now = new Date().toISOString();
  const projects: PrismProject[] = [];
  const changes: ProjectChange[] = [];
  let unchanged = 0;
  const problems: CsvProblem[] = [];
  const notes: string[] = [];
  // A comment typed beside the table: the spreadsheet widens every row for it, the header with a blank.
  const unnamed = stored ? header.flatMap((name, index) => (name === '' && namedRows.some((row) => cellAt(row, index) !== '') ? [`column ${index + 1}`] : [])) : [];
  if (notRead.length + unnamed.length > 0) notes.push(`Not read: ${[...notRead, ...unnamed].join(', ')}.`);
  if (addsProjects && notThere.length > 0) notes.push(`Not in the file, so left blank or at the default${stored ? ' in new projects' : ''}: ${notThere.join(', ')}.`);
  notes.push(...header.flatMap((name) => OLD_NAME_NOTES[bare(name)] ?? []));
  if (order && dates.some(({ text }) => parseDate(text, undefined) === 'ambiguous')) notes.push(`Dates are read ${order.first} first, as ${order.shownBy} shows.`);

  const noStage = ({ processVariant }: PrismProject, stage: string) => `The ${PROCESS_VARIANT_LABELS[processVariant]} process has no ${stage} stage.`;

  /**
   * A row's cells in `columns` as a new project, or on top of `before`, the stored one it names. Also the
   * cells that cannot be read (`found`) and the columns that are not blank (`filled`).
   */
  function readRow(row: readonly string[], rowNumber: number, before: PrismProject | undefined, columns: readonly Column[] = COLUMNS) {
    const found: CsvProblem[] = [];
    /** A cell's text; blank too when it says what the export wrote, which is no edit. */
    const cell = (column: Column): string => {
      const written = columns.includes(column) ? cellAt(row, at.get(column)) : '';
      const text = isDateColumn(column) ? withStoredYear(written, before?.[DATE_FIELDS[column]]) : written;
      const isPt = holdsPt && column === 'prob_development';
      return before && !isPt && text === clean(exportedCell(before, column) ?? '') ? '' : text;
    };
    const name = capProjectName(nameIn(row));
    const report = (column: string, problem: string): void => {
      found.push({ row: rowNumber, project: name, column: named(column), problem });
    };

    /** An enum cell's value, however it is written; blank takes the default. */
    function choice<T extends string>(column: 'stage' | 'status' | 'innovation_type', options: readonly T[], fallback: T): T {
      const text = cell(column);
      if (text === '') return fallback;
      const match = options.find((option) => bare(option) === bare(text));
      if (match === undefined) report(column, `“${text}” is not one of ${options.join(', ')}.`);
      return match ?? fallback;
    }
    const stage = choice('stage', StageGateStageSchema.options, before?.stage ?? 'discovery');
    // The gate picks the ECV formula, so it must be the one that opens the stage; blank takes that one.
    const gateNumber = openingGate('full', stage);
    const gate = cell('gate_number');
    if (before) {
      if (stage !== before.stage) {
        if (!stagesFor(before.processVariant).includes(stage)) report('stage', noStage(before, stage));
        else if (!isActiveProject(before)) report('stage', `The project is ${before.status}. Make it active before you move its stage.`);
        else if (!allowedStageMoves(before).includes(stage)) report('stage', `The project is in ${before.stage}. Moving it to ${stage} takes a gate decision.`);
      }
      if (gate !== '' && Number(gate) !== before.gateNumber) report('gate_number', `The project is at Gate ${before.gateNumber}. A gate decision moves it.`);
    } else if (gate !== '' && found.length === 0 && Number(gate) !== gateNumber) {
      report('gate_number', `Gate “${gate}” does not open the ${stage} stage; Gate ${gateNumber} does.`);
    }
    const status = choice('status', PrismProjectStatusSchema.options, before?.status ?? 'active');
    const refusedStatus = before && statusRefusal({ ...before, stage }, status);
    if (refusedStatus) report('status', refusedStatus);
    const innovationType = choice('innovation_type', InnovationTypeSchema.options, before?.innovationType ?? 'incremental');
    if (before && !isProductProject(before)) {
      if (cell('innovation_type') !== '') report('innovation_type', 'An AI-adoption project has no innovation type.');
      if (cell('trl') !== '') report('trl', 'An AI-adoption project has no TRL.');
    }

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
      // A payoff below 0 can be stored, by its cash flows, and an untouched cell is no edit.
      else if (value < 0 && !(before && Number(exportedCell(before, column)) === value)) report(column, `“${text}” is below 0.`);
      return value;
    };
    const base = before?.financials ?? newFinancials(discountRate, EVEN_PROBABILITIES);
    const payoff = amount('payoff_pv');
    let costed = base;
    for (const [field, column] of COST_COLUMNS) {
      const cost = amount(column);
      // A 0 in the file is an estimate; a blank cell is none.
      if (cost !== null) costed = { ...costed, ...withCost(costed, field, cost) };
    }

    const probability = (column: (typeof PROBABILITY_COLUMNS)[number], fallback: number): number => {
      const text = numberText(column);
      if (text === null || text === '') return fallback;
      const value = parseProbability(text);
      if (value === null) report(column, `“${text}” is not a probability from 0 to 1, or 0% to 100%.`);
      return value ?? fallback;
    };
    const probabilities = {
      probabilityDevelopmentSuccess: probability('prob_development', base.probabilityDevelopmentSuccess),
      probabilityCommercialSuccess: probability('prob_commercial_success', base.probabilityCommercialSuccess),
      probabilityValidationSuccess: probability('prob_validation', base.probabilityValidationSuccess),
      probabilityFeasibilitySuccess: probability('prob_feasibility', base.probabilityFeasibilitySuccess),
    };
    // The old column holds Pt = Pd × Pv, so Pd takes both.
    if (holdsPt && cell('prob_development') !== '') {
      const [pt, pv] = [probabilities.probabilityDevelopmentSuccess, probabilities.probabilityValidationSuccess];
      if (cell('prob_validation') === '' && (!before || chancesUntouched(before.financials))) report('prob_validation', 'prob_technical_success needs it: technical success is development times validation.');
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
    const startDate = date('start_date');
    const nextGateDate = date('next_gate_date');
    const targetLaunchDate = date('target_launch_date');
    const [starts, launches] = [startDate ?? before?.startDate, targetLaunchDate ?? before?.targetLaunchDate];
    if (before && (startDate || targetLaunchDate) && starts && launches && launches < starts) report('target_launch_date', 'The launch is before the start date.');

    const lead = cell('lead') || (before?.lead ?? '');
    const fields = {
      description: cell('description') || (before?.description ?? ''),
      stage,
      status,
      innovationType,
      ...(trl !== undefined && { trl }),
      sponsor: cell('sponsor') || (before?.sponsor ?? ''),
      lead,
      ...(startDate === undefined ? {} : { startDate }),
      ...(nextGateDate === undefined ? {} : { nextGateDate }),
      ...(targetLaunchDate === undefined ? {} : { targetLaunchDate }),
      financials: {
        ...costed,
        ...probabilities,
        // One sum, so it takes the place of whatever the project's yearly cash flows were.
        ...(payoff !== null && { cashFlows: payoff === 0 && !stored ? [] : [{ year: 0, amount: payoff }], pv: payoff }),
        // Probabilities the file gives are entered estimates; blank ones are the defaults.
        ...(PROBABILITY_COLUMNS.some((column) => cell(column)) ? { probabilitiesSetAt: now } : {}),
      },
    };
    const project = before
      ? settleProject({ ...before, ...fields }, before, now)
      : newProject(
          {
            id: newId(),
            portfolioId,
            name,
            gateNumber,
            processVariant: 'full',
            trackType: 'commercial',
            teamMembers: lead ? [{ id: newId(), name: lead, role: 'Project Lead', allocationPercent: 100 }] : [],
            vocEvidenceNotes: '',
            ...fields,
          },
          now,
        );
    const parsed = PrismProjectSchema.safeParse(project);
    if (found.length === 0 && !parsed.success) report(parsed.error.issues[0]?.path.join('.') ?? '', 'The value is not valid.');
    return { project, found, filled: COLUMNS.filter((column) => column !== 'name' && cell(column) !== '') };
  }

  /**
   * What a row changes in a stored project. It is read twice: whole, to find the cells the export would
   * now write differently, then those cells alone, so a cell a spreadsheet only rewrote ($5.00 for 5) changes nothing.
   */
  function readChange(row: readonly string[], rowNumber: number, before: PrismProject): { found: CsvProblem[]; change: ProjectChange | null } {
    const { project, found, filled } = readRow(row, rowNumber, before);
    const changed = filled.filter((column) => exportedCell(project, column) !== exportedCell(before, column));
    if (changed.length === 0) return { found, change: null };
    const after = readRow(row, rowNumber, before, changed).project;
    // Its page takes no edit either while it stands there; a row that changes nothing passes.
    if (after.stage === before.stage && !stagesFor(before.processVariant).includes(before.stage)) {
      found.push({ row: rowNumber, project: before.name, column: named('stage'), problem: noStage(before, before.stage) });
    }

    const warnings: string[] = [];
    // The export's own `updatedAt` column; a date a spreadsheet has rewritten no longer ends in Z, and is not compared.
    const exportedAt = cellAt(row, header!.indexOf('Updated'));
    if (exportedAt.endsWith('Z') && Date.parse(exportedAt) < Date.parse(before.updatedAt)) warnings.push('Changed in PrismOS since this file was exported');
    const flows = before.financials.cashFlows;
    if (after.financials.cashFlows !== flows && flows.some(({ year }) => year !== 0)) warnings.push(`Replaces ${flows.length} yearly cash ${flows.length === 1 ? 'flow' : 'flows'}`);
    const formerLead = after.lead === before.lead ? undefined : after.teamMembers.find((member) => member.name === before.lead);
    if (formerLead) warnings.push(`The team still lists ${formerLead.name} as ${formerLead.role}`);
    return { found, change: { before, after, warnings } };
  }

  function changesNothing(row: readonly string[], rowNumber: number, project: PrismProject): boolean {
    const { found, change } = readChange(row, rowNumber, project);
    return found.length === 0 && change === null;
  }

  /** The first row with each name. */
  const rowOf = new Map<string, number>();
  /** The stored projects of a shared name that a row has matched. */
  const taken = new Set<string>();
  for (const [index, row] of rows.entries()) {
    if (index <= headerIndex || isBlank(row)) continue;
    const rowNumber = index + 1;
    const fullName = nameIn(row);
    if (!fullName) {
      notes.push(`Row ${rowNumber} has no name, so it is skipped.`);
      continue;
    }
    const reportName = (problem: string): void => {
      problems.push({ row: rowNumber, project: capProjectName(fullName), column: named('name'), problem });
    };
    const extra = stored ? row.findIndex((cell, i) => i >= header.length && cell.trim() !== '') : -1;
    if (extra !== -1) {
      const problem = `“${row[extra]!.trim()}” is past the last column. An amount such as 600,000 needs quotes, or no comma.`;
      problems.push({ row: rowNumber, project: capProjectName(fullName), column: `column ${extra + 1}`, problem });
      continue;
    }
    const key = nameKey(fullName);
    const matches = storedAs(row);
    if (matches.length > 1) {
      // Rows that change none of the projects with their name, one row for each, need not say which one they mean.
      const same = matches.find((project) => !taken.has(project.id) && changesNothing(row, rowNumber, project));
      if (same) {
        taken.add(same.id);
        unchanged++;
      } else reportName(`${matches.length} projects have this name. Rename all but one in PrismOS first.`);
      continue;
    }
    const twin = stored && rowOf.get(key);
    if (twin !== undefined) {
      reportName(`Row ${twin} has this name too.`);
      continue;
    }
    rowOf.set(key, rowNumber);
    const [before] = matches;
    if (before) {
      const { found, change } = readChange(row, rowNumber, before);
      problems.push(...found);
      if (change) changes.push(change);
      else unchanged++;
    } else {
      if (capProjectName(fullName) !== fullName) notes.push(`Row ${rowNumber}: the name is cut to ${PROJECT_NAME_MAX} characters.`);
      const { project, found } = readRow(row, rowNumber, undefined);
      problems.push(...found);
      projects.push(project);
    }
  }

  if (problems.length > 0) return { problems };
  const uncosted = projects.filter((project) => isActiveProject(project) && noEcvReason(project) === null && missingCosts(project) !== null).map(({ name }) => name);
  if (uncosted.length > 0) {
    const more = uncosted.length > 3 ? ` and ${uncosted.length - 3} more` : '';
    notes.push(`A cost still ahead is blank, so there is no rank for ${uncosted.slice(0, 3).join(', ')}${more}.`);
  }
  return namedRows.length > 0 ? { projects, changes, unchanged, notes } : noProjects;
}
