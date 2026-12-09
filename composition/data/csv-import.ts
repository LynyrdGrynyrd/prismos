/**
 * CSV import for PrismOS projects.
 * Parses the standard CSV template and returns PrismProject objects with sensible defaults.
 * No external dependencies — uses a hand-rolled CSV parser to handle quoted fields.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import {
  StageGateStageSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
} from '@/modules/projects/model/prism-project';

// ---------------------------------------------------------------------------
// CSV parser
// ---------------------------------------------------------------------------

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// ---------------------------------------------------------------------------
// Column index map (matches template header order)
// ---------------------------------------------------------------------------

const COLUMNS = {
  name: 0,
  description: 1,
  stage: 2,
  gate_number: 3,
  status: 4,
  innovation_type: 5,
  trl: 6,
  sponsor: 7,
  lead: 8,
  expected_revenue: 9,
  development_cost: 10,
  validation_cost: 11,
  commercialization_cost: 12,
  feasibility_cost: 13,
  resources_remaining: 14,
  prob_technical_success: 15,
  prob_commercial_success: 16,
  prob_market_validation: 17,
  prob_feasibility: 18,
} as const;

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
 * Parse a CSV string (matching the prismos-import-template.csv column order)
 * into an array of PrismProject objects ready for localStorage storage.
 *
 * Rows with a missing or blank `name` field are skipped with a console warning.
 * Invalid enum values fall back to safe defaults.
 *
 * @param csvText  Raw CSV text from a file read.
 * @param portfolioId  The current portfolio ID to assign imported projects to.
 */
export function importProjectsFromCsv(csvText: string, portfolioId: string): PrismProject[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    console.warn('[csv-import] File has no data rows.');
    return [];
  }

  // Skip header row
  const dataLines = lines.slice(1);
  const now = new Date().toISOString();
  const projects: PrismProject[] = [];

  for (const [i, line] of dataLines.entries()) {
    const row = parseCsvLine(line);
    const lineNum = i + 2; // 1-indexed, accounting for header

    const name = row[COLUMNS.name] ?? '';
    if (!name) {
      console.warn(`[csv-import] Row ${lineNum}: missing required field "name" — skipped.`);
      continue;
    }

    // Validate enums with fallbacks
    const stageRaw = row[COLUMNS.stage] ?? 'discovery';
    const stageParsed = StageGateStageSchema.safeParse(stageRaw);
    if (!stageParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown stage "${stageRaw}" — defaulting to "discovery".`);
    }
    const stage = stageParsed.success ? stageParsed.data : 'discovery';

    const statusRaw = row[COLUMNS.status] ?? 'active';
    const statusParsed = PrismProjectStatusSchema.safeParse(statusRaw);
    if (!statusParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown status "${statusRaw}" — defaulting to "active".`);
    }
    const status = statusParsed.success ? statusParsed.data : 'active';

    const innovationRaw = row[COLUMNS.innovation_type] ?? 'incremental';
    const innovationParsed = InnovationTypeSchema.safeParse(innovationRaw);
    if (!innovationParsed.success) {
      console.warn(`[csv-import] Row ${lineNum}: unknown innovation_type "${innovationRaw}" — defaulting to "incremental".`);
    }
    const innovationType = innovationParsed.success ? innovationParsed.data : 'incremental';

    const lead = row[COLUMNS.lead] ?? '';
    const teamMembers = lead
      ? [{ id: crypto.randomUUID(), name: lead, role: 'Project Lead', allocationPercent: 100 }]
      : [];

    const gateNumber = Math.max(1, Math.min(5, Math.round(num(row[COLUMNS.gate_number], 1))));
    const trl = Math.max(1, Math.min(9, Math.round(num(row[COLUMNS.trl], 1))));

    const project: PrismProject = {
      id: crypto.randomUUID(),
      portfolioId,
      name,
      description: row[COLUMNS.description] ?? '',
      stage,
      gateNumber,
      status,
      innovationType,
      trl,
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: row[COLUMNS.sponsor] ?? '',
      lead,
      teamMembers,
      stakeholders: [],
      vocEvidenceNotes: '',
      prismEvaluations: [],
      gateDecisions: [],
      tags: [],
      financials: {
        devCost: num(row[COLUMNS.development_cost], 0),
        commercializationCost: num(row[COLUMNS.commercialization_cost], 0),
        validationCost: num(row[COLUMNS.validation_cost], 0),
        feasibilityCost: num(row[COLUMNS.feasibility_cost], 0),
        discountRate: 0.05,
        cashFlows: [],
        probabilityDevelopmentSuccess: num(row[COLUMNS.prob_technical_success], 0.5),
        probabilityValidationSuccess: num(row[COLUMNS.prob_market_validation], 0.5),
        probabilityCommercialSuccess: num(row[COLUMNS.prob_commercial_success], 0.5),
        probabilityFeasibilitySuccess: num(row[COLUMNS.prob_feasibility], 0.5),
        resourcesRemaining: num(row[COLUMNS.resources_remaining], 0),
        resourcesRemainingUnit: 'dollars',
        pv: num(row[COLUMNS.expected_revenue], 0),
        ecv: 0,
      },
      createdAt: now,
      updatedAt: now,
    };

    projects.push(project);
  }

  return projects;
}
