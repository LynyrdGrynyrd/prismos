/**
 * Stage-gated canvas validation — feature-local pure logic for ProjectCanvas.
 *
 * Source of truth for commercial+full: docs/plans/spec-v2.md §F-06 (verbatim quote below).
 * Source for variants (lite/xpress/TD): PrismOS-interpreted compression of the Full schema —
 * Cooper has not published exact per-variant requirement tables. See docs/research/03-stage-gate-process.md.
 *
 * Co-located with ProjectCanvas.tsx per AGENTS.md "Locality of Behavior".
 */

import type { PrismProject, ProcessVariant, ProjectCanvas, TrackType } from '@/modules/projects/model';

/**
 * Verbatim quote from docs/plans/spec-v2.md:521-526:
 *
 * | Gate | Required Canvas Fields |
 * |-|-|
 * | 1 (Idea Screen) | name + description |
 * | 2 (Scoping) | + targetMarket, valueProposition |
 * | 3 (Business Case) | + technicalApproach, competitiveLandscape |
 * | 4+ (Development) | all 5 fields |
 *
 * Note: `name` and `description` live on PrismProject, not ProjectCanvas.
 * The other fields live on ProjectCanvas.
 */

export type RequiredProjectField = 'name' | 'description';
export type RequiredCanvasField = keyof ProjectCanvas;
export type RequiredField =
  | { source: 'project'; key: RequiredProjectField }
  | { source: 'canvas'; key: RequiredCanvasField };

const GATE_1_FIELDS: RequiredField[] = [
  { source: 'project', key: 'name' },
  { source: 'project', key: 'description' },
];

const GATE_2_FIELDS: RequiredField[] = [
  ...GATE_1_FIELDS,
  { source: 'canvas', key: 'targetMarket' },
  { source: 'canvas', key: 'valueProposition' },
];

const GATE_3_FIELDS: RequiredField[] = [
  ...GATE_2_FIELDS,
  { source: 'canvas', key: 'technicalApproach' },
  { source: 'canvas', key: 'competitiveLandscape' },
];

const GATE_4_FIELDS: RequiredField[] = [
  ...GATE_3_FIELDS,
  { source: 'canvas', key: 'productDescription' },
];

export const CANVAS_GATE_REQUIREMENTS: Readonly<Record<1 | 2 | 3 | 4 | 5, readonly RequiredField[]>> = {
  1: GATE_1_FIELDS,
  2: GATE_2_FIELDS,
  3: GATE_3_FIELDS,
  4: GATE_4_FIELDS,
  5: GATE_4_FIELDS,
};

// ---------------------------------------------------------------------------
// Variant-specific gate requirements (B-1.5)
// ---------------------------------------------------------------------------

/**
 * Lite (gates 1, 3, 5, numbered as in the full process; `modules/projects/model/stage-gate-map.ts`).
 * PrismOS interpretation: G1 = idea screen, G3 = combined scoping+business case,
 * G5 = combined development+testing.
 */
const LITE_GATE_1: RequiredField[] = GATE_1_FIELDS;
const LITE_GATE_3: RequiredField[] = [
  ...LITE_GATE_1,
  { source: 'canvas', key: 'targetMarket' },
  { source: 'canvas', key: 'valueProposition' },
  { source: 'canvas', key: 'technicalApproach' },
];
const LITE_GATE_5: RequiredField[] = [
  ...LITE_GATE_3,
  { source: 'canvas', key: 'competitiveLandscape' },
  { source: 'canvas', key: 'productDescription' },
];

/**
 * XPress (gates 1 and 3, minimal overhead). G1 is the idea screen of every
 * commercial variant; G3, the one decision gate on a small modification, needs
 * the bare minimum for a go/no-go call.
 */
const XPRESS_GATE_3: RequiredField[] = [
  ...GATE_1_FIELDS,
  { source: 'canvas', key: 'valueProposition' },
];

/**
 * Stage-Gate TD (4 gates, technology-first). Different field-emphasis order
 * vs commercial: technicalApproach is required earliest because the technology
 * is the deliverable, not a product.
 */
const TD_GATE_1: RequiredField[] = [
  ...GATE_1_FIELDS,
  { source: 'canvas', key: 'technicalApproach' },
];
const TD_GATE_2: RequiredField[] = [
  ...TD_GATE_1,
  { source: 'canvas', key: 'targetMarket' },
];
const TD_GATE_3: RequiredField[] = [
  ...TD_GATE_2,
  { source: 'canvas', key: 'valueProposition' },
];
const TD_GATE_4: RequiredField[] = [
  ...TD_GATE_3,
  { source: 'canvas', key: 'competitiveLandscape' },
  { source: 'canvas', key: 'productDescription' },
];

type VariantTable = Readonly<Record<number, readonly RequiredField[]>>;

/**
 * (track, variant) → gate-number → required fields. Keys are the gates the
 * variant holds (`gatesFor` in `modules/projects/model/stage-gate-map.ts`); a
 * gate the variant does not hold reads the highest held gate below it.
 *
 * - commercial + full → CANVAS_GATE_REQUIREMENTS (gates 1-5)
 * - commercial + lite → gates 1, 3, 5
 * - commercial + xpress → gates 1, 3
 * - technology-development + td → gates 1-4 (TD1-TD4)
 * - ai-adoption → none: the brief describes a product, and RAPID gates read SPARK (S-11)
 * - any other combo → absent (`scopeFor` reports it unsupported)
 */
const VARIANT_REQUIREMENTS: Readonly<Record<TrackType, Partial<Record<ProcessVariant, VariantTable>>>> = {
  commercial: {
    full: CANVAS_GATE_REQUIREMENTS,
    lite: { 1: LITE_GATE_1, 3: LITE_GATE_3, 5: LITE_GATE_5 },
    xpress: { 1: GATE_1_FIELDS, 3: XPRESS_GATE_3 },
  },
  'technology-development': {
    td: { 1: TD_GATE_1, 2: TD_GATE_2, 3: TD_GATE_3, 4: TD_GATE_4 },
  },
  'ai-adoption': {},
};

/**
 * Human-readable label for a required field. Used in warning text and CTAs.
 */
export const FIELD_LABELS: Record<RequiredProjectField | RequiredCanvasField, string> = {
  name: 'Project name',
  description: 'Description',
  productDescription: 'Product description',
  targetMarket: 'Target market',
  valueProposition: 'Value proposition',
  technicalApproach: 'Technical approach',
  competitiveLandscape: 'Competitive landscape',
};

// ---------------------------------------------------------------------------
// Validator
// ---------------------------------------------------------------------------

/**
 * Result of evaluating a project's canvas completeness against its current gate.
 *
 * `scope`:
 * - 'commercial-full' | 'commercial-lite' | 'commercial-xpress' | 'td':
 *   warnings apply; the variant-specific requirements table was used.
 * - 'unsupported': (track, variant) combo isn't defined (e.g. commercial+td or
 *   technology-development+lite). UI should suppress warnings rather than
 *   render misleading ones.
 * - 'undefined-canvas': project.canvas === undefined — treat as ungated until
 *   the user opens the brief, to avoid noisy warnings on legacy data.
 */
export type CanvasCompletionScope =
  | 'commercial-full'
  | 'commercial-lite'
  | 'commercial-xpress'
  | 'td'
  | 'unsupported'
  | 'undefined-canvas';

export interface CanvasCompletionStatus {
  complete: boolean;
  /** Required fields not yet filled at the current gate. Empty when complete. */
  missing: RequiredField[];
  /** Total required fields at the current gate. */
  total: number;
  /** Required fields that are filled (non-blank, non-whitespace). */
  filled: number;
  scope: CanvasCompletionScope;
}

const EMPTY_STATUS: CanvasCompletionStatus = {
  complete: true,
  missing: [],
  total: 0,
  filled: 0,
  scope: 'undefined-canvas',
};

const UNSUPPORTED_STATUS: CanvasCompletionStatus = {
  complete: true,
  missing: [],
  total: 0,
  filled: 0,
  scope: 'unsupported',
};

/**
 * Whether the status comes from a requirements table, so the brief's status line, its
 * Complete markers and the Gate Reviews badges apply (U-36): every variant, not only full.
 */
export function hasBriefRequirements(status: CanvasCompletionStatus): boolean {
  return status.scope !== 'unsupported' && status.scope !== 'undefined-canvas';
}

function scopeFor(trackType: TrackType, variant: ProcessVariant): CanvasCompletionScope | null {
  if (trackType === 'commercial') {
    if (variant === 'full') return 'commercial-full';
    if (variant === 'lite') return 'commercial-lite';
    if (variant === 'xpress') return 'commercial-xpress';
    return null;
  }
  if (trackType === 'technology-development' && variant === 'td') return 'td';
  return null;
}

/** The requirements of the highest gate the table holds at or below `gateNumber` (rounded; below 1 reads as 1). */
function requirementsAt(table: VariantTable, gateNumber: number): readonly RequiredField[] {
  const gate = Math.max(1, Math.round(gateNumber));
  const held = Object.keys(table).map(Number).filter((key) => key <= gate);
  return table[Math.max(...held)] ?? [];
}

function isFilled(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function isProjectFieldFilled(project: PrismProject, key: RequiredProjectField): boolean {
  return isFilled(project[key]);
}

function isCanvasFieldFilled(canvas: ProjectCanvas | undefined, key: RequiredCanvasField): boolean {
  if (!canvas) return false;
  return isFilled(canvas[key]);
}

function isFieldFilled(project: PrismProject, field: RequiredField): boolean {
  return field.source === 'project'
    ? isProjectFieldFilled(project, field.key)
    : isCanvasFieldFilled(project.canvas, field.key);
}

/**
 * Compute canvas completion status for a project at its current gate.
 *
 * Pure function. Same input → same output (and same reference for `EMPTY_STATUS`
 * / `UNSUPPORTED_STATUS` short-circuits) so callers can safely memoize.
 *
 * @param project The PrismProject to evaluate.
 * @param gateNumber The gate to validate against. Use `project.gateNumber`
 *   from the caller — passed explicitly so warnings track the *current* gate
 *   and not the max gate ever reached (downgrade case).
 */
export function getCanvasCompletionStatus(
  project: PrismProject,
  gateNumber: number,
): CanvasCompletionStatus {
  const scope = scopeFor(project.trackType, project.processVariant);
  if (scope === null) {
    return UNSUPPORTED_STATUS;
  }

  if (project.canvas === undefined) {
    return EMPTY_STATUS;
  }

  const required = requirementsAt(VARIANT_REQUIREMENTS[project.trackType][project.processVariant]!, gateNumber);

  const missing: RequiredField[] = [];
  let filled = 0;
  for (const field of required) {
    if (isFieldFilled(project, field)) {
      filled += 1;
    } else {
      missing.push(field);
    }
  }

  return {
    complete: missing.length === 0,
    missing,
    total: required.length,
    filled,
    scope,
  };
}

/**
 * Required fields for a given gate. Defaults to commercial+full for
 * back-compat (B-1 callers); pass (track, variant) for variant-specific
 * requirements (B-1.5).
 */
export function getRequiredCanvasFields(
  gateNumber: number,
  trackType: TrackType = 'commercial',
  variant: ProcessVariant = 'full',
): readonly RequiredField[] {
  const table = VARIANT_REQUIREMENTS[trackType][variant];
  if (!table) return [];
  return requirementsAt(table, gateNumber);
}
