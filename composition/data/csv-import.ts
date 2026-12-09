/**
 * CSV import for PrismOS projects.
 * Parses the standard CSV template and returns PrismProject objects with sensible defaults.
 * No external dependencies: a hand-rolled RFC 4180 parser.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import {
  StageGateStageSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
} from '@/modules/projects/model/prism-project';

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

// ---------------------------------------------------------------------------
// Helper: safe numeric parse with fallback
// ---------------------------------------------------------------------------

function num(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = parseFloat(value);
  return isNaN(n) ? fallback : n;
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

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
 */
export function importProjectsFromCsv(
  csvText: string,
  portfolioId: string,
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

    // Validate enums with fallbacks
    const stageRaw = cell('stage') || 'discovery';
    const stageParsed = StageGateStageSchema.safeParse(stageRaw);
    if (!stageParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown stage "${stageRaw}" — defaulting to "discovery".`);
    }
    const stage = stageParsed.success ? stageParsed.data : 'discovery';

    const statusRaw = cell('status') || 'active';
    const statusParsed = PrismProjectStatusSchema.safeParse(statusRaw);
    if (!statusParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown status "${statusRaw}" — defaulting to "active".`);
    }
    const status = statusParsed.success ? statusParsed.data : 'active';

    const innovationRaw = cell('innovation_type') || 'incremental';
    const innovationParsed = InnovationTypeSchema.safeParse(innovationRaw);
    if (!innovationParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown innovation_type "${innovationRaw}" — defaulting to "incremental".`);
    }
    const innovationType = innovationParsed.success ? innovationParsed.data : 'incremental';

    const lead = cell('lead');
    const teamMembers = lead
      ? [{ id: crypto.randomUUID(), name: lead, role: 'Project Lead', allocationPercent: 100 }]
      : [];

    const revenue = num(cell('expected_revenue'), 0);
    const gateNumber = Math.max(1, Math.min(5, Math.round(num(cell('gate_number'), 1))));
    const trl = Math.max(1, Math.min(9, Math.round(num(cell('trl'), 1))));

    const project: PrismProject = {
      id: crypto.randomUUID(),
      portfolioId,
      name,
      description: cell('description'),
      stage,
      gateNumber,
      status,
      innovationType,
      trl,
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: cell('sponsor'),
      lead,
      teamMembers,
      stakeholders: [],
      vocEvidenceNotes: '',
      prismEvaluations: [],
      gateDecisions: [],
      tags: [],
      financials: {
        devCost: num(cell('development_cost'), 0),
        commercializationCost: num(cell('commercialization_cost'), 0),
        validationCost: num(cell('validation_cost'), 0),
        feasibilityCost: num(cell('feasibility_cost'), 0),
        discountRate: 0.05,
        cashFlows: revenue ? [{ year: 0, amount: revenue }] : [],
        probabilityDevelopmentSuccess: num(cell('prob_technical_success'), 0.5),
        probabilityValidationSuccess: num(cell('prob_market_validation'), 0.5),
        probabilityCommercialSuccess: num(cell('prob_commercial_success'), 0.5),
        probabilityFeasibilitySuccess: num(cell('prob_feasibility'), 0.5),
        resourcesRemaining: num(cell('resources_remaining'), 0),
        resourcesRemainingUnit: 'dollars',
        pv: revenue,
        ecv: 0,
      },
      createdAt: now,
      updatedAt: now,
    };

    projects.push(project);
  }

  return projects.length > 0 ? { projects } : noProjects;
}
