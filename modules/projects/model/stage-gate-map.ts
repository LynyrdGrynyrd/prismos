import type { PrismProject, ProcessVariant, StageGateStage } from './prism-project';

/** Every stage, in process order. */
export const STAGES: readonly StageGateStage[] = [
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
];

interface VariantMap {
  /** The gates the variant holds, in full-process numbers so the ECV dispatch is unchanged. */
  gates: readonly number[];
  /** The stages the variant offers. TD stops at development: its Gate 4 hands the project on. */
  stages: readonly StageGateStage[];
  /** `gateNumber` in each stage: the last gate passed, the one that opened it (discovery: 1). */
  opening: Partial<Record<StageGateStage, number>>;
  /** The gate that closes each stage; a stage without one moves on without a gate. */
  closing: Partial<Record<StageGateStage, number>>;
}

/**
 * The stage-to-gate map per process variant. Full is Cooper's five gates. Cooper names Lite's
 * Gate 3; the Lite set {1, 3, 5}, the XPress set {1, 3} and the TD stage fit are Pippin
 * readings (docs/specs/gates.md, G-02).
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (Lite, XPress and the technology-development process).
 * @see Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE EMR, early access (RAPID: four stages, four gates).
 */
const MAP: Record<ProcessVariant, VariantMap> = {
  full: {
    gates: [1, 2, 3, 4, 5],
    stages: STAGES,
    opening: { discovery: 1, scoping: 1, 'business-case': 2, development: 3, testing: 4, launch: 5, 'post-launch': 5 },
    closing: { discovery: 1, scoping: 2, 'business-case': 3, development: 4, testing: 5 },
  },
  lite: {
    gates: [1, 3, 5],
    stages: STAGES,
    opening: { discovery: 1, scoping: 1, 'business-case': 1, development: 3, testing: 3, launch: 5, 'post-launch': 5 },
    closing: { discovery: 1, 'business-case': 3, testing: 5 },
  },
  xpress: {
    gates: [1, 3],
    stages: STAGES,
    opening: { discovery: 1, scoping: 1, 'business-case': 1, development: 3, testing: 3, launch: 3, 'post-launch': 3 },
    closing: { discovery: 1, 'business-case': 3 },
  },
  td: {
    gates: [1, 2, 3, 4],
    stages: ['discovery', 'scoping', 'business-case', 'development'],
    opening: { discovery: 1, scoping: 1, 'business-case': 2, development: 3 },
    closing: { discovery: 1, scoping: 2, 'business-case': 3, development: 4 },
  },
  // RAPID reuses the stored stages under its own labels (`getStageLabel`): no scoping, and
  // Scale to Production (launch) moves on to ongoing production without a gate.
  rapid: {
    gates: [1, 2, 3, 4],
    stages: ['discovery', 'business-case', 'development', 'testing', 'launch', 'post-launch'],
    opening: { discovery: 1, 'business-case': 1, development: 2, testing: 3, launch: 4, 'post-launch': 4 },
    closing: { discovery: 1, 'business-case': 2, development: 3, testing: 4 },
  },
};

/** The gates a variant holds. */
export function gatesFor(variant: ProcessVariant): readonly number[] {
  return MAP[variant].gates;
}

/** The stages a variant offers. */
export function stagesFor(variant: ProcessVariant): readonly StageGateStage[] {
  return MAP[variant].stages;
}

/**
 * The gate a project is at in `stage`: the last gate passed. A stage the variant does not
 * offer (TD past development) takes the variant's last gate.
 */
export function openingGate(variant: ProcessVariant, stage: StageGateStage): number {
  const { opening, gates } = MAP[variant];
  return opening[stage] ?? gates[gates.length - 1]!;
}

/** The gate that closes `stage`, the project's next review; null when the stage moves on without one. */
export function closingGate(variant: ProcessVariant, stage: StageGateStage): number | null {
  return MAP[variant].closing[stage] ?? null;
}

/**
 * The stage a Go at `gate` opens: the one after the stage the gate closes. Null when none follows, as at
 * technology development's Gate 4, which hands the project on, or when the variant holds no such gate.
 */
export function stageOpenedBy(variant: ProcessVariant, gate: number): StageGateStage | null {
  const stages = stagesFor(variant);
  const closed = stages.findIndex((stage) => closingGate(variant, stage) === gate);
  return closed === -1 ? null : (stages[closed + 1] ?? null);
}

/** The gates still ahead of a project in `stage`, from the one that closes it on. */
export function gatesAhead(variant: ProcessVariant, stage: StageGateStage): number[] {
  const stages = stagesFor(variant);
  const from = stages.indexOf(stage);
  return from === -1 ? [] : stages.slice(from).flatMap((s) => closingGate(variant, s) ?? []);
}

/**
 * The stages an edit may move a project to: its own, then forward through stages no gate closes.
 * Crossing a gate takes a recorded Go, and going back takes a Recycle.
 */
export function allowedStageMoves({ processVariant, stage }: Pick<PrismProject, 'processVariant' | 'stage'>): StageGateStage[] {
  const stages = stagesFor(processVariant);
  const moves = [stage];
  for (let i = stages.indexOf(stage); i !== -1 && i < stages.length - 1 && closingGate(processVariant, stages[i]!) === null; i++) {
    moves.push(stages[i + 1]!);
  }
  return moves;
}
