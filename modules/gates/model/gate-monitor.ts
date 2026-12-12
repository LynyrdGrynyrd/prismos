import { PRISM_GATE_CUTOFF } from '@/modules/prism/model';
import { isProductProject, mrlLag, type PrismProject } from '@/modules/projects/model';
import { sparkGatekeeperMeans, sparkPositive, sparkTotal, type ScorecardRecord } from '@/modules/strategy/model';
import { gateSnapshot, reviewGate } from './decision-outcome';
import { conditionStatus, projectConditions } from './gate-conditions';
import { byRecorded, isGoDecision, type GateReviewRecord, type GateSnapshot } from './gate-review';

// Thresholds of the gate monitor. The band widths are PrismOS conventions (docs/specs/gates.md, G-11).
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

/** One reason to call a gate review between gates, value signals first. */
export type GateSignal =
  | { kind: 'ecv-negative' }
  /** `change` is the fraction of the plan, negative. */
  | { kind: 'ecv-drop'; change: number }
  | { kind: 'pi-drop'; change: number }
  /** `change` is in Ps, a fraction: -0.12 is 12 points down. */
  | { kind: 'ps-drop'; change: number }
  | { kind: 'score-below'; score: number }
  /** An AI-adoption project's latest SPARK total, below 65 (S-11). */
  | { kind: 'spark-below'; score: number }
  | { kind: 'next-gate-date-passed'; date: string }
  | { kind: 'gate-date-passed'; gate: number; date: string }
  | { kind: 'conditions-overdue'; count: number }
  | { kind: 'hold-age'; since: string }
  | { kind: 'mrl-lag'; lag: number };

export interface GateMonitorReading {
  /** The plan agreed at the gate that opened the current stage: its latest Go or Conditional Go with a snapshot. */
  plan: { review: GateReviewRecord; snapshot: GateSnapshot } | null;
  /** The same numbers today. */
  now: GateSnapshot;
  signals: GateSignal[];
}

/** How far below plan, as a fraction of it, when it is more than `limit` below; null otherwise or with no positive plan. */
function dropBelow(plan: number | null, now: number | null, limit: number): number | null {
  if (plan === null || now === null || plan <= 0) return null;
  return now < plan * (1 - limit) ? (now - plan) / plan : null;
}

/** The ISO date `months` calendar months on, falling on the last day of a shorter month. */
function monthsAfter(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/**
 * Watches a project between gates (G-11): what has moved against the plan agreed at its last Go,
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
  const now = gateSnapshot(project, today);
  const signals: GateSignal[] = [];

  if (plan) {
    const { ecv, pi, ps } = plan.snapshot;
    const ecvChange = dropBelow(ecv, now.ecv, ECV_DROP_LIMIT);
    if (ecv !== null && ecv >= 0 && now.ecv !== null && now.ecv < 0) signals.push({ kind: 'ecv-negative' });
    else if (ecvChange !== null) signals.push({ kind: 'ecv-drop', change: ecvChange });
    const piChange = dropBelow(pi, now.pi, PI_DROP_LIMIT);
    if (piChange !== null) signals.push({ kind: 'pi-drop', change: piChange });
    // Rounded, so that a drop of exactly 0.10 (0.8 to 0.7, 0.10000000000000009 in floating point) is not past it.
    if (ps !== null && now.ps !== null && Math.round((ps - now.ps) * 1e6) / 1e6 > PS_DROP_LIMIT) {
      signals.push({ kind: 'ps-drop', change: now.ps - ps });
    }
  }
  if (now.prismScore !== null && now.prismScore < PRISM_GATE_CUTOFF) {
    signals.push({ kind: 'score-below', score: now.prismScore });
  }
  if (!isProductProject(project)) {
    // The latest SPARK scoring up to the gate under review: this gate's, else the one before.
    const spark = scorecards
      .filter((s) => s.projectId === project.id && s.kind === 'spark-2025' && s.gateNumber <= gate)
      .toSorted((a, b) => b.gateNumber - a.gateNumber)[0];
    const total = spark ? sparkTotal(sparkGatekeeperMeans(spark.raters)) : null;
    if (total !== null && !sparkPositive(total)) signals.push({ kind: 'spark-below', score: total });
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

  return { plan, now, signals };
}
