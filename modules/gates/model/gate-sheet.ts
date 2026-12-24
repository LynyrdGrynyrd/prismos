import { isPrismComplete, currentEvaluation, isActiveProject, isProductProject, openRisksBySeverity, reviewedGate } from '@/modules/projects/model';
import type { PrismProject, ProjectRisk } from '@/modules/projects/model';
import { rankCriteriaByImpact, type CriterionImpact } from '@/modules/prism/model';
import {
  latestSparkResult,
  sparkGatekeeperMeans,
  sparkScoredCount,
  sparkTotal,
  vbsGatekeeperMeans,
  vbsScoredCount,
  vbsTotal,
  type ScorecardRecord,
} from '@/modules/strategy/model';
import { heldConditions, type HeldCondition } from './gate-conditions';
import { gateCriteria, type GateCriteria } from './gate-criteria';
import type { GateNumber } from './gate-numbers';
import { byRecorded, type GateReviewRecord } from './gate-review';

/** What the sheet for a coming gate prints, chosen from the project's records. */
export interface GateSheet {
  /** The gate the project's next review decides; a stopped project keeps the gate that closed it. */
  gate: number;
  criteria: GateCriteria;
  /** The latest decision, when it was taken at this gate: a Kill or Hold, or a Recycle within the stage. */
  decided: GateReviewRecord | null;
  conditions: HeldCondition[];
  /** The latest review that answered the supply questions, and the eco-design ones. */
  supplyReview: GateReviewRecord | null;
  ecoReview: GateReviewRecord | null;
  /** The date planned for the next review; null once it has passed. */
  nextReview: string | null;
  topRisks: ProjectRisk[];
  /** Null until all 7 PRISM criteria are scored. */
  impact: { strengths: CriterionImpact[]; weaknesses: CriterionImpact[] } | null;
  scorecards: GateNumber[];
}

/** A scorecard's total out of 100, or how many of its criteria are scored so far. */
function scorecardValue(total: number | null, scored: number, criteria: number): string {
  if (total !== null) return `${total.toFixed(1)} of 100`;
  return scored > 0 ? `${scored} of ${criteria} scored` : 'Not scored';
}

/** The gatekeepers' scorecard at the gate: the VBS for a product, SPARK for an AI tool. Neither feeds Ps, ECV or PI. */
function scorecardNumbers(project: PrismProject, gate: number, scorecards: readonly ScorecardRecord[]): GateNumber[] {
  const kind = isProductProject(project) ? 'vbs-2023' : 'spark-2025';
  const raters = scorecards.find((s) => s.projectId === project.id && s.kind === kind && s.gateNumber === gate)?.raters ?? [];
  if (kind === 'vbs-2023') {
    const means = vbsGatekeeperMeans(raters);
    return [{ term: `VBS (Gate ${gate})`, value: scorecardValue(vbsTotal(means), vbsScoredCount(means), 10) }];
  }
  const means = sparkGatekeeperMeans(raters);
  const total = sparkTotal(means);
  // Until this gate's SPARK is complete, the last complete one stands, as the gate monitor reads it.
  const standing = total === null ? latestSparkResult(scorecards, project.id, gate) : null;
  return [
    ...(standing ? [{ term: `SPARK (Gate ${standing.gateNumber})`, value: `${standing.total.toFixed(1)} of 100` }] : []),
    { term: `SPARK (Gate ${gate})`, value: scorecardValue(total, sparkScoredCount(means), 7) },
  ];
}

/** The sheet for the gate the project's next review decides (`reviewedGate`). `today` is YYYY-MM-DD. */
export function gateSheet(
  project: PrismProject,
  { reviews, scorecards, templates, today }: {
    reviews: readonly GateReviewRecord[];
    scorecards: readonly ScorecardRecord[];
    templates: Readonly<Record<string, GateCriteria>>;
    today: string;
  },
): GateSheet {
  const gate = reviewedGate(project);
  const active = isActiveProject(project);
  const own = reviews.filter((r) => r.projectId === project.id).toSorted(byRecorded);
  const latest = own.at(-1);
  const prism = currentEvaluation(project)?.calculations;
  // Go records a new next gate date; any other decision leaves the old one, which may have passed.
  const upcoming = active && project.nextGateDate !== undefined && project.nextGateDate >= today;
  return {
    gate,
    criteria: gateCriteria(project.processVariant, gate, templates),
    decided: latest?.gateNumber === gate ? latest : null,
    // As the conditions badge does: a killed or completed project has no conditions left to meet.
    conditions: active ? heldConditions(own, project, today).filter(({ status }) => status !== 'met') : [],
    supplyReview: own.findLast((r) => (r.supplyCheck?.length ?? 0) > 0) ?? null,
    ecoReview: own.findLast((r) => (r.ecoCheck?.length ?? 0) > 0) ?? null,
    nextReview: upcoming ? project.nextGateDate! : null,
    topRisks: openRisksBySeverity(project.risks ?? []).slice(0, 3),
    impact: prism && isPrismComplete(prism) ? rankCriteriaByImpact(prism.mainScores) : null,
    scorecards: scorecardNumbers(project, gate, scorecards),
  };
}

