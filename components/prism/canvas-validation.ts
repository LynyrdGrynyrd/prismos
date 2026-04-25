/**
 * Stage-gated canvas validation — feature-local pure logic for ProjectCanvas.
 *
 * Source of truth: docs/plans/spec-v2.md §F-06 (verbatim quote below).
 * Co-located with ProjectCanvas.tsx per AGENTS.md "Locality of Behavior".
 *
 * Scope guard (B-1): commercial track + full process variant only.
 * TD track and lite/xpress variants return scope='unsupported' until B-1.5.
 */

import type { PrismProject, ProjectCanvas } from '@/types/prism-project';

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
 * - 'commercial-full': project is commercial track + full variant; warnings apply.
 * - 'unsupported': project uses TD track or lite/xpress variant — gating
 *   semantics are not yet defined (B-1.5 follow-up). UI should suppress
 *   warnings and show a "stage-gating not yet available" affordance instead.
 * - 'undefined-canvas': project.canvas === undefined — treat as ungated until
 *   the user opens the brief, to avoid noisy warnings on legacy data.
 */
export interface CanvasCompletionStatus {
  complete: boolean;
  /** Required fields not yet filled at the current gate. Empty when complete. */
  missing: RequiredField[];
  /** Total required fields at the current gate. */
  total: number;
  /** Required fields that are filled (non-blank, non-whitespace). */
  filled: number;
  scope: 'commercial-full' | 'unsupported' | 'undefined-canvas';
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
  if (project.trackType !== 'commercial' || project.processVariant !== 'full') {
    return UNSUPPORTED_STATUS;
  }

  if (project.canvas === undefined) {
    return EMPTY_STATUS;
  }

  const clamped = Math.max(1, Math.min(5, Math.round(gateNumber))) as 1 | 2 | 3 | 4 | 5;
  const required = CANVAS_GATE_REQUIREMENTS[clamped];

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
    scope: 'commercial-full',
  };
}

/**
 * Required fields for a given gate (1-5). Convenience accessor for UI copy
 * (e.g. gate-specific empty-state CTAs).
 */
export function getRequiredCanvasFields(gateNumber: number): readonly RequiredField[] {
  const clamped = Math.max(1, Math.min(5, Math.round(gateNumber))) as 1 | 2 | 3 | 4 | 5;
  return CANVAS_GATE_REQUIREMENTS[clamped];
}
