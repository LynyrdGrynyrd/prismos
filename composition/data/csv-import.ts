/**
 * CSV import for PrismOS projects.
 * Parses the standard CSV template and returns PrismProject objects with sensible defaults.
 * No external dependencies: a hand-rolled RFC 4180 parser.
 */

import type * as z from '@/shared/lib/zod';
import { EVEN_PROBABILITIES, capProjectName, newFinancials, newProject, type PrismProject } from '@/modules/projects/model';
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
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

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
  'expected_revenue',
  'development_cost',
  'validation_cost',
  'commercialization_cost',
  'feasibility_cost',
  'resources_remaining',
  'prob_technical_success',
  'prob_commercial_success',
  'prob_market_validation',
  'prob_feasibility',
] as const;

const PROBABILITY_COLUMNS = ['prob_technical_success', 'prob_commercial_success', 'prob_market_validation', 'prob_feasibility'] as const;
const AMOUNT_COLUMNS = ['development_cost', 'validation_cost', 'commercialization_cost', 'feasibility_cost', 'resources_remaining'] as const;

function numberOr(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseFloat(value);
  return isNaN(n) ? fallback : n;
}

/**
 * Parse a CSV in the prismos-import-template.csv layout into PrismProject objects.
 * Columns are found by header name, in any order; all template columns are required.
 * A PrismOS export CSV (it has `id` and `ecv`) is refused: JSON is the restore path.
 *
 * Rows with a missing or blank `name` field are skipped with a console warning.
 * Invalid enum values fall back to safe defaults. `expected_revenue` becomes a
 * year-0 cash flow, so the PV derived on load equals it.
 *
 * @param csvText  Raw CSV text from a file read.
 * @param portfolioId  The current portfolio ID to assign imported projects to.
 * @param discountRate  The portfolio's default discount rate (0-1), which the CSV has no column for.
 */
export function importProjectsFromCsv(
  csvText: string,
  portfolioId: string,
  discountRate: number,
): { projects: PrismProject[] } | { error: string } {
  const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };
  const [header, ...dataRows] = parseCsv(csvText.replace(/^\uFEFF/, ''));
  if (!header) return noProjects;
  const names = header.map((h) => h.trim());
  if (names.includes('id') && names.includes('ecv')) {
    return { error: 'This is an export file. Use Import JSON to restore.' };
  }
  const missing = COLUMNS.filter((column) => !names.includes(column));
  if (missing.length > 0) return { error: `Missing columns: ${missing.join(', ')}.` };

  const now = new Date().toISOString();
  const projects: PrismProject[] = [];

  for (const [i, row] of dataRows.entries()) {
    const lineNum = i + 2; // 1-indexed, accounting for header
    // Trimmed cell, without the apostrophe a CSV export puts before a formula character.
    const cell = (column: (typeof COLUMNS)[number]): string => {
      const value = (row[names.indexOf(column)] ?? '').trim();
      return /^'[=+\-@\t\r]/.test(value) ? value.slice(1) : value;
    };

    const name = cell('name');
    if (!name) {
      console.warn(`[csv-import] Row ${lineNum}: missing required field "name" — skipped.`);
      continue;
    }

    // An enum cell's value, or its default when the cell is blank or holds an unknown value (with a warning).
    const choice = <T extends string>(column: 'stage' | 'status' | 'innovation_type', schema: z.ZodType<T>, fallback: T): T => {
      const raw = cell(column) || fallback;
      const parsed = schema.safeParse(raw);
      if (parsed.success) return parsed.data;
      console.warn(`[csv-import] Row ${lineNum}: unknown ${column} "${raw}" — defaulting to "${fallback}".`);
      return fallback;
    };
    const stage = choice('stage', StageGateStageSchema, 'discovery');
    const status = choice('status', PrismProjectStatusSchema, 'active');
    const innovationType = choice('innovation_type', InnovationTypeSchema, 'incremental');

    const lead = cell('lead');
    const teamMembers = lead
      ? [{ id: crypto.randomUUID(), name: lead, role: 'Project Lead', allocationPercent: 100 }]
      : [];

    // A value the project cannot hold stops the import here, before the confirm, naming the cell (C-19).
    for (const column of PROBABILITY_COLUMNS) {
      const value = cell(column);
      if (value && !(Number(value) >= 0 && Number(value) <= 1)) return { error: `Row ${lineNum}: ${column} must be a number from 0 to 1.` };
    }
    for (const column of AMOUNT_COLUMNS) {
      const value = cell(column);
      if (value && !(Number(value) >= 0)) return { error: `Row ${lineNum}: ${column} must be an amount of 0 or more.` };
    }
    // The gate picks the ECV formula, so it must be the one that opens the stage; blank takes that one.
    const opening = openingGate('full', stage);
    const gateNumber = cell('gate_number') ? Number(cell('gate_number')) : opening;
    if (gateNumber !== opening) {
      return { error: `Row ${lineNum}: gate_number ${cell('gate_number')} does not open the ${stage} stage; Gate ${opening} does.` };
    }

    const revenue = numberOr(cell('expected_revenue'), 0);
    // Blank stays unset: a level nobody gave would read as a claim.
    const trl = cell('trl') ? { trl: Math.max(1, Math.min(9, Math.round(numberOr(cell('trl'), 1)))) } : {};

    const project = newProject(
      {
        id: crypto.randomUUID(),
        portfolioId,
        name: capProjectName(name),
        description: cell('description'),
        stage,
        gateNumber,
        status,
        innovationType,
        ...trl,
        processVariant: 'full',
        trackType: 'commercial',
        sponsor: cell('sponsor'),
        lead,
        teamMembers,
        vocEvidenceNotes: '',
        financials: {
          ...newFinancials(discountRate, {
            probabilityDevelopmentSuccess: numberOr(cell('prob_technical_success'), EVEN_PROBABILITIES.probabilityDevelopmentSuccess),
            probabilityValidationSuccess: numberOr(cell('prob_market_validation'), EVEN_PROBABILITIES.probabilityValidationSuccess),
            probabilityCommercialSuccess: numberOr(cell('prob_commercial_success'), EVEN_PROBABILITIES.probabilityCommercialSuccess),
            probabilityFeasibilitySuccess: numberOr(cell('prob_feasibility'), EVEN_PROBABILITIES.probabilityFeasibilitySuccess),
          }),
          devCost: numberOr(cell('development_cost'), 0),
          commercializationCost: numberOr(cell('commercialization_cost'), 0),
          validationCost: numberOr(cell('validation_cost'), 0),
          feasibilityCost: numberOr(cell('feasibility_cost'), 0),
          cashFlows: revenue ? [{ year: 0, amount: revenue }] : [],
          resourcesRemaining: numberOr(cell('resources_remaining'), 0),
          pv: revenue,
          // Probabilities the file gives are entered estimates; blank ones are the defaults (handoff block 5).
          ...(PROBABILITY_COLUMNS.some((column) => cell(column)) ? { probabilitiesSetAt: now } : {}),
        },
      },
      now,
    );

    const parsed = PrismProjectSchema.safeParse(project);
    if (!parsed.success) return { error: `Row ${lineNum}: ${parsed.error.issues[0]?.path.join('.') ?? 'a value'} is not valid.` };
    projects.push(parsed.data);
  }

  return projects.length > 0 ? { projects } : noProjects;
}
