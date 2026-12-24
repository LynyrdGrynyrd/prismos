import type { ProjectFinancials } from '@/modules/financials/model/project-financials';

export type CashFlow = ProjectFinancials['cashFlows'][number];

/** The last year the grid takes. A calendar year (2027) would be the discount exponent and price a cash flow near $0. */
export const LAST_YEAR = 50;

/** One cell of the grid. `nth` tells apart a year an older version stored twice. */
export interface Cell {
  year: number;
  nth: number;
}

export interface GridRow extends Cell {
  /** Null for a year with nothing stored. */
  amount: number | null;
}

/** The stored cash flows and the open years that hold none yet, by year. */
export function gridRows(cashFlows: readonly CashFlow[], openYears: readonly number[]): GridRow[] {
  const count = new Map<number, number>();
  const stored = cashFlows.map(({ year, amount }) => {
    const nth = count.get(year) ?? 0;
    count.set(year, nth + 1);
    return { year, nth, amount };
  });
  const empty = [...new Set(openYears)].filter((year) => !count.has(year)).map((year) => ({ year, nth: 0, amount: null }));
  return [...stored, ...empty].sort((a, b) => a.year - b.year || a.nth - b.nth);
}

/** The cash flows with one cell set to `amount`; null takes it out, so an empty cell stores nothing. */
export function withAmount(cashFlows: readonly CashFlow[], { year, nth }: Cell, amount: number | null): CashFlow[] {
  const index = cashFlows.flatMap((cashFlow, i) => (cashFlow.year === year ? [i] : []))[nth];
  if (index === undefined) return amount === null ? [...cashFlows] : [...cashFlows, { year, amount }];
  return cashFlows.flatMap((cashFlow, i) => {
    if (i !== index) return [cashFlow];
    return amount === null ? [] : [{ year, amount }];
  });
}

/** The first year after launch that has no row, or null when all 50 do. */
export function nextYear(rows: readonly Cell[]): number | null {
  const years = new Set(rows.map(({ year }) => year));
  for (let year = 1; year <= LAST_YEAR; year++) if (!years.has(year)) return year;
  return null;
}

/** `count` cells from `rows[from]` down, going on to new years past the last row; fewer when the years run out. */
export function cellsBelow(rows: readonly GridRow[], from: number, count: number): Cell[] {
  const cells: Cell[] = rows.slice(from, from + count).map(({ year, nth }) => ({ year, nth }));
  for (let year = (rows.at(-1)?.year ?? 0) + 1; cells.length < count && year <= LAST_YEAR; year++) cells.push({ year, nth: 0 });
  return cells;
}

const AMOUNT = /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/** One spreadsheet cell as an amount: "$1,200", "(1,200)" is -1200, blank or an accounting "-" is null. */
function pastedAmount(text: string): number | null | undefined {
  const plain = text.replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  if (plain === '' || plain === '-') return null;
  return AMOUNT.test(plain) && Number.isFinite(Number(plain)) ? Number(plain) : undefined;
}

/**
 * One column (a number per line) or one row (split by tabs) copied from a spreadsheet, as amounts.
 * Null when it is neither, or when a cell is not a number.
 */
export function parsePastedAmounts(text: string): (number | null)[] | null {
  // A copied column ends with a line break of its own.
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const cells = lines.length === 1 ? lines[0]!.split('\t') : lines;
  if (cells.some((cell) => cell.includes('\t'))) return null;
  const amounts = cells.map(pastedAmount);
  return amounts.every((amount) => amount !== undefined) ? amounts : null;
}
