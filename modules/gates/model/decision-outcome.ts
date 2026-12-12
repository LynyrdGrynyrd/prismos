import {
  closingGate,
  currentEvaluation,
  isActiveProject,
  isPrismComplete,
  isProductProject,
  nextGateNumber,
  stagesFor,
} from '@/modules/projects/model';
import type { PrismProject, StageGateStage } from '@/modules/projects/model';
import type { GateProjectState, GateReviewDecision, GateSnapshot } from './gate-review';

/** The gate a project's next review decides: the one that closes its stage. Null when no gate closes it, or the project is killed or completed. */
export function reviewGate(project: PrismProject): number | null {
  return isActiveProject(project) ? closingGate(project.processVariant, project.stage) : null;
}

/** The stages a Recycle can return to: the variant's stages up to the current one. */
export function recycleStages(project: PrismProject): readonly StageGateStage[] {
  const stages = stagesFor(project.processVariant);
  return stages.slice(0, stages.indexOf(project.stage) + 1);
}

/**
 * Where a decision at the project's review gate leaves it (G-03). Go, with or without conditions
 * (G-10), opens the next stage at that gate; with no next stage (technology development's Gate 4 hands the work on) the project is
 * complete. Kill and Hold keep stage and gate. Recycle goes back to `returnStage` (the current
 * stage by default) at its opening gate. Go and Recycle make the project active again.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (Go agrees a date for the next gate;
 *   Recycle: "go back and redo or fix some tasks in the previous stage").
 */
export function decisionOutcome(
  project: PrismProject,
  decision: GateReviewDecision,
  returnStage: StageGateStage = project.stage,
): GateProjectState {
  const { stage, gateNumber, processVariant } = project;
  switch (decision) {
    case 'go':
    case 'conditional-go': {
      const stages = stagesFor(processVariant);
      const gate = closingGate(processVariant, stage) ?? gateNumber;
      const next = stages[stages.indexOf(stage) + 1];
      return next ? { stage: next, gateNumber: gate, status: 'active' } : { stage, gateNumber: gate, status: 'completed' };
    }
    case 'kill':
      return { stage, gateNumber, status: 'killed' };
    case 'hold':
      return { stage, gateNumber, status: 'on-hold' };
    case 'recycle':
      return { stage: returnStage, gateNumber: nextGateNumber(project, returnStage), status: 'active' };
  }
}

/**
 * What the project stood at when the decision was taken: the ECV inputs and results at its gate,
 * PI, the investment still to make, and the PRISM Ps and score (null until 7 of 7 criteria are scored).
 * Reads a settled project, whose financials are already derived for its gate.
 *
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA (dynamic ECV).
 */
export function gateSnapshot(project: PrismProject, capturedAt: string): GateSnapshot {
  const { financials } = project;
  // PRISM does not apply to an AI-adoption project (S-11), even one carrying an evaluation from another track.
  const calculations = isProductProject(project) ? currentEvaluation(project)?.calculations : undefined;
  const prism = calculations && isPrismComplete(calculations) ? calculations : null;
  return {
    gateNumber: project.gateNumber,
    capturedAt,
    ecv: financials.ecv,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: financials.pv,
      probabilityCommercialSuccess: financials.probabilityCommercialSuccess,
      probabilityValidationSuccess: financials.probabilityValidationSuccess,
      probabilityDevelopmentSuccess: financials.probabilityDevelopmentSuccess,
      probabilityFeasibilitySuccess: financials.probabilityFeasibilitySuccess,
      commercializationCost: financials.commercializationCost,
      validationCost: financials.validationCost,
      devCost: financials.devCost,
      feasibilityCost: financials.feasibilityCost,
    },
    ps: prism ? prism.ps / 100 : null,
    prismScore: prism ? prism.totalScore : null,
    pi: financials.productivityIndex ?? null,
    resourcesRemaining: financials.resourcesRemaining,
  };
}
