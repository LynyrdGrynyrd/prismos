import { PRISM_GATE_CUTOFF } from '@/modules/prism/model';
import { beforeSpending, isOverEstimate } from '@/modules/financials/model';
import { assumptionsDue, calculateBudgetVariance, deriveFinancials, getStageLabel, isProductProject, missingCosts, mrlLag, noEcvReason, type PrismProject } from '@/modules/projects/model';
import { latestSparkResult, sparkPositive, type ScorecardRecord } from '@/modules/strategy/model';
import { gateSnapshot, reviewGate } from './decision-outcome';
import { conditionStatus, projectConditions } from './gate-conditions';
import { byRecorded, isGoDecision, type GateReviewRecord, type GateSnapshot } from './gate-review';

// Thresholds of the gate monitor. The band widths are Pippin conventions (docs/specs/gates.md, G-11).
/** ECV more than 20% below plan. */
export const ECV_DROP_LIMIT = 0.2;
/** PI more than 20% below plan. */
export const PI_DROP_LIMIT = 0.2;
/** Ps more than 0.10 below plan. */
export const PS_DROP_LIMIT = 0.1;
/**
 * On hold more than three months.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (a Hold is "up or out" after three months).
 */
export const HOLD_LIMIT_MONTHS = 3;

/** One reason to call a gate review between gates: someone raised the red flag, then the value signals. */
export type GateSignal =
  | { kind: 'red-flag' }
  | { kind: 'ecv-negative' }
  /** `change` is the fraction of the plan, negative. `spentCounted`: money spent since is counted, so the ECV from today is another figure. */
  | { kind: 'ecv-drop'; change: number; spentCounted: boolean }
  | { kind: 'pi-drop'; change: number; spentCounted: boolean }
  /** `change` is in Ps, a fraction: -0.12 is 12 points down. */
  | { kind: 'ps-drop'; change: number }
  /** `stage` is its name. `costsAhead` counts what is left of it as free, so the ECV and PI look better than they are. */
  | { kind: 'stage-over-estimate'; stage: string }
  | { kind: 'score-below'; score: number }
  /** An AI-adoption project's latest SPARK total, below 65. */
  | { kind: 'spark-below'; score: number }
  | { kind: 'next-gate-date-passed'; date: string }
  | { kind: 'gate-date-passed'; gate: number; date: string }
  | { kind: 'conditions-overdue'; count: number }
  | { kind: 'hold-age'; since: string }
  | { kind: 'mrl-lag'; lag: number }
  /** Assumptions proved wrong since the latest decision: the plan it agreed rests on them. */
  | { kind: 'assumptions-wrong'; count: number };

/** One line a gate meeting reads before it decides: a signal, or a fact that is no call for a review by itself. */
export type AgendaItem =
  | GateSignal
  /** Stages compared with their plan, by name; `percent` over it, negative under. */
  | { kind: 'budget'; stages: string; percent: number }
  /** `missing` says which ("Testing cost not entered"): the ECV counts them as free. */
  | { kind: 'costs-not-entered'; missing: string }
  /** Trials failed at customers that have passed none since. */
  | { kind: 'trials-failed'; count: number }
  /** Assumptions the coming gate was to have an answer to. */
  | { kind: 'assumptions-untested'; count: number };

export interface GateMonitorReading {
  /** The plan agreed at the gate that opened the current stage: its latest Go or Conditional Go with a snapshot. */
  plan: { review: GateReviewRecord; snapshot: GateSnapshot } | null;
  /** The same numbers on today's estimates, with the money spent since put back, so plan and now compare. */
  now: GateSnapshot;
  /** What the project is worth from today: money already spent is out of it. */
  fromToday: Pick<GateSnapshot, 'ecv' | 'pi'>;
  /** Whether money has been spent since, so that `now` and `fromToday` differ. */
  spentCounted: boolean;
  signals: GateSignal[];
  /** The one list the project page, the gate review form and the one-pager show: the signals, then the facts. */
  agenda: AgendaItem[];
}

/** How far below plan, as a fraction of it, when it is more than `limit` below; null otherwise or with no positive plan. */
function dropBelow(plan: number | null, now: number | null, limit: number): number | null {
  if (plan === null || now === null || plan <= 0) return null;
  return now < plan * (1 - limit) ? (now - plan) / plan : null;
}

/** The costs the ECV at `gate` lacks, the budget off plan, the trials failed since each customer last passed one, and the assumptions still untested. */
function meetingFacts(project: PrismProject, gate: number): AgendaItem[] {
  const facts: AgendaItem[] = [];
  const missing = noEcvReason(project, gate) === null ? missingCosts(project) : null;
  if (missing !== null) facts.push({ kind: 'costs-not-entered', missing });
  const { status, stages, variancePercent } = calculateBudgetVariance(project);
  if ((status === 'over-budget' || status === 'under-budget') && variancePercent !== null) {
    facts.push({ kind: 'budget', stages: stages.map((s) => getStageLabel(s, project.processVariant)).join(' and '), percent: variancePercent });
  }
  const failed = (project.customerQualifications ?? []).flatMap(({ trials }) => {
    const passed = trials.filter((t) => t.result === 'pass').map((t) => t.date).sort().at(-1) ?? '';
    return trials.filter((t) => t.result === 'fail' && t.date > passed);
  });
  if (failed.length > 0) facts.push({ kind: 'trials-failed', count: failed.length });
  const untested = assumptionsDue(project, gate).length;
  if (untested > 0) facts.push({ kind: 'assumptions-untested', count: untested });
  return facts;
}

/** The ISO date `months` calendar months on, falling on the last day of a shorter month. */
function monthsAfter(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/**
 * Watches a project between gates: what has moved against the plan agreed at its last Go,
 * and what is late. Only for a project a gate review can still decide (active, red-flag or on
 * hold, with a gate closing its stage); null otherwise. The signals advise a review; they decide
 * nothing. The plan is compared only at the gate it was agreed at, so both use one ECV formula.
 * `today` is YYYY-MM-DD.
 *
 * @see Cooper, R.G. & Zhao, Y. (2026). kHUB, 2026-08-05 (gatekeepers "convene gate reviews when
 *   signals indicate negative information or heightened risk"; dynamic gate metrics: economic
 *   value, likelihood of success, productivity index, on-time performance).
 * @see Cooper, R.G. (2026, June): the plan "is agreed by the project team and managers at the previous gate".
 * @see Cooper, R.G. (2025). "Making Go/Kill Decisions for AI in NPD: The SPARK Model." IEEE EMR 53(5)
 *   (an AI-adoption project has no ECV, Ps or PI plan; its signal is the SPARK total, 65 "typically" positive).
 */
export function monitorProject(
  project: PrismProject,
  reviews: readonly GateReviewRecord[],
  today: string,
  scorecards: readonly ScorecardRecord[] = [],
): GateMonitorReading | null {
  const gate = reviewGate(project);
  if (gate === null) return null;

  const own = reviews.filter((r) => r.projectId === project.id).toSorted(byRecorded);
  const planReview = own.findLast((r) => isGoDecision(r.decision) && r.snapshot?.gateNumber === project.gateNumber);
  const plan = planReview?.snapshot ? { review: planReview, snapshot: planReview.snapshot } : null;
  const { ecv: ecvToday, productivityIndex: piToday } = project.financials;
  const asPlanned = { ...project, financials: beforeSpending(project.financials) };
  const now = gateSnapshot({ ...asPlanned, financials: deriveFinancials(asPlanned) }, today);
  const spentCounted = ecvToday !== null && now.ecv !== null && Math.round(ecvToday - now.ecv) !== 0;
  const signals: GateSignal[] = project.status === 'red-flag' ? [{ kind: 'red-flag' }] : [];

  // Below $0 from here on, money spent already left out: the strongest reason to stop.
  const negative = ecvToday !== null && ecvToday < 0;
  if (negative) signals.push({ kind: 'ecv-negative' });
  if (plan) {
    const { ecv, pi, ps } = plan.snapshot;
    const ecvChange = dropBelow(ecv, now.ecv, ECV_DROP_LIMIT);
    if (ecvChange !== null && !negative) signals.push({ kind: 'ecv-drop', change: ecvChange, spentCounted });
    const piChange = dropBelow(pi, now.pi, PI_DROP_LIMIT);
    if (piChange !== null) signals.push({ kind: 'pi-drop', change: piChange, spentCounted });
    // Rounded, so that a drop of exactly 0.10 (0.8 to 0.7, 0.10000000000000009 in floating point) is not past it.
    if (ps !== null && now.ps !== null && Math.round((ps - now.ps) * 1e6) / 1e6 > PS_DROP_LIMIT) {
      signals.push({ kind: 'ps-drop', change: now.ps - ps });
    }
  }
  if (isOverEstimate(project.financials, project.stage)) {
    signals.push({ kind: 'stage-over-estimate', stage: getStageLabel(project.stage, project.processVariant) });
  }
  if (now.prismScore !== null && now.prismScore < PRISM_GATE_CUTOFF) {
    signals.push({ kind: 'score-below', score: now.prismScore });
  }
  if (!isProductProject(project)) {
    // The standing SPARK result: this gate's once complete, else the gate before's.
    const spark = latestSparkResult(scorecards, project.id, gate);
    if (spark && !sparkPositive(spark.total)) signals.push({ kind: 'spark-below', score: spark.total });
  }
  if (project.nextGateDate !== undefined && project.nextGateDate < today) {
    signals.push({ kind: 'next-gate-date-passed', date: project.nextGateDate });
  }
  const projected = project.projectedGateDates?.[String(gate)];
  if (projected !== undefined && projected < today) signals.push({ kind: 'gate-date-passed', gate, date: projected });
  const overdue = projectConditions(reviews, project.id).filter(
    ({ condition }) => conditionStatus(condition, project, today) === 'overdue',
  ).length;
  if (overdue > 0) signals.push({ kind: 'conditions-overdue', count: overdue });
  const latest = own.at(-1);
  if (project.status === 'on-hold' && latest?.decision === 'hold' && monthsAfter(latest.reviewDate, HOLD_LIMIT_MONTHS) < today) {
    signals.push({ kind: 'hold-age', since: latest.reviewDate });
  }
  const lag = mrlLag(project);
  if (lag !== null) signals.push({ kind: 'mrl-lag', lag });
  const wrong = (project.assumptions ?? []).filter(
    ({ result }) => result?.held === false && (latest === undefined || Date.parse(result.at) > Date.parse(latest.createdAt)),
  ).length;
  if (wrong > 0) signals.push({ kind: 'assumptions-wrong', count: wrong });

  return { plan, now, fromToday: { ecv: ecvToday, pi: piToday ?? null }, spentCounted, signals, agenda: [...signals, ...meetingFacts(project, gate)] };
}
