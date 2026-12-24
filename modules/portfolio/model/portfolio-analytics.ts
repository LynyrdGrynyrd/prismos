/**
 * PrismOS Portfolio Analytics — pure functions for portfolio-level analysis.
 *
 * All functions are pure: no side effects, no React/Zustand/repo imports.
 * Empty arrays return zeroed results, never throw.
 * "Active" means `isActiveProject` (modules/projects/model/project-lifecycle.ts): not killed or completed.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed.
 * Note: PrismOS-original UX heuristics (e.g., risk-tone bands, KPI cut-offs)
 * are flagged inline as "PrismOS interpretation" and should not be attributed to Cooper.
 */

import type { EndMarket, PrismProject } from '@/modules/projects/model';
import { currentEvaluation, ecvGate, isActiveProject, isPrismComplete, isProductProject } from '@/modules/projects/model';
import { psBand } from '@/modules/prism/model';
import { costsAhead } from '@/modules/financials/model';
import type { IdeaModel } from '@/modules/ideas/model';
import type { GateReviewRecord } from '@/modules/gates/model';

// ---------------------------------------------------------------------------
// 2. rankByProductivityIndex
// ---------------------------------------------------------------------------

/**
 * Ranks active projects by Productivity Index (PI = ECV / resourcesRemaining), highest first:
 * the highest get resources first.
 *
 * - A project worth something with nothing left to spend (`paidFor`) has no PI but asks for nothing,
 *   so it comes first.
 * - Only dollars rank against dollars. A project counted in person-days, or with no ECV, has no rank
 *   (`rank: null`) and follows in its original order; the first keeps its own PI, per person-day.
 *
 * @see Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19–31 (rank by PI until resources run out).
 */
export function rankByProductivityIndex(projects: PrismProject[]): {
  projectId: string;
  projectName: string;
  pi: number | null;
  paidFor: boolean;
  rank: number | null;
}[] {
  const rows = projects.filter(isActiveProject).map((p) => {
    const { productivityIndex, ecv, resourcesRemaining, resourcesRemainingUnit } = p.financials;
    const paidFor = resourcesRemainingUnit === 'dollars' && resourcesRemaining === 0 && ecv !== null && ecv > 0;
    const pi = productivityIndex ?? (ecv !== null && resourcesRemaining > 0 ? ecv / resourcesRemaining : null);
    const ranks = paidFor || (resourcesRemainingUnit === 'dollars' && pi !== null);
    return { projectId: p.id, projectName: p.name, pi, paidFor, ranks };
  });
  const order = (row: (typeof rows)[number]) => (row.paidFor ? Infinity : row.ranks ? (row.pi ?? -Infinity) : -Infinity);
  // Stable, so rows that tie or have no rank keep their order.
  const sorted = rows.toSorted((a, b) => (a.ranks === b.ranks ? (order(a) === order(b) ? 0 : order(b) - order(a)) : a.ranks ? -1 : 1));
  return sorted.map(({ ranks, ...row }, index) => ({ ...row, rank: ranks ? index + 1 : null }));
}

// ---------------------------------------------------------------------------
// 5. buildEcvTimeSeries
// ---------------------------------------------------------------------------

/**
 * Extracts the ECV snapshots from one project's gate reviews, returning a
 * chronological time series suitable for charting.
 *
 * Only reviews with a snapshot whose ECV is not null are included. Results are
 * sorted by gate number ascending (earliest gate first).
 *
 * Note: PrismOS visualization concept. Cooper has not published a "Dynamic ECV"
 * paper; the underlying ECV-per-gate snapshot pattern is implied by the
 * gate-specific ECV formulas (see Cooper 2023 PDMA).
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function buildEcvTimeSeries(
  reviews: readonly GateReviewRecord[],
): { gate: number; date: string; ecv: number }[] {
  return reviews
    .flatMap(({ snapshot }) =>
      snapshot?.ecv == null ? [] : [{ gate: snapshot.gateNumber, date: snapshot.capturedAt, ecv: snapshot.ecv }],
    )
    .sort((a, b) => a.gate - b.gate);
}

// ---------------------------------------------------------------------------
// 6. generateBubbleChartData
// ---------------------------------------------------------------------------

/**
 * Produces data points for the portfolio risk-reward bubble chart.
 *
 *   x     = Ps (%), probability of success from the latest PRISM evaluation
 *   y     = the reward: what the project is worth if it succeeds, its payoff (PV) less the costs still
 *           ahead. Not the ECV, which already weighs the payoff by its chance: that would put the risk
 *           on both axes
 *   ecv   = the ECV, for the tooltip and to tell a project that loses value on average
 *   size  = resourcesRemaining (proxy for bubble radius; use sqrt in chart layer)
 *   status (the chart colors a status that needs attention)
 *   prismScore = PRISM total score (0-100), for the tooltip
 *
 * Only active projects that have both a complete (7 of 7) PRISM evaluation and an ECV are plotted:
 * a project without one has no position on that axis, and drawing it at 0 would
 * place it among the White Elephants.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (Risk-Reward bubble diagram, Ch. 5)
 * @see Cooper, R.G. (2000). "Winning With New Products: Doing It Right." Ivey Business Journal, Jul-Aug 2000, p. 60 (project value on one axis, probability of success on the other).
 */
export function generateBubbleChartData(
  projects: PrismProject[],
): {
  id: string;
  name: string;
  x: number;
  y: number;
  ecv: number;
  prismScore: number;
  size: number;
  resourcesUnit: PrismProject['financials']['resourcesRemainingUnit'];
  status: PrismProject['status'];
  stage: string;
  innovationType: string;
}[] {
  return projects
    .filter((p) => isActiveProject(p) && isProductProject(p))
    .flatMap((p) => {
      const ecv = p.financials.ecv;
      const calculations = currentEvaluation(p)?.calculations;
      if (ecv === null || !calculations || !isPrismComplete(calculations)) return [];

      return [{
        id: p.id,
        name: p.name,
        x: calculations.ps,
        y: p.financials.pv - costsAhead(p.financials, ecvGate(p)).total,
        ecv,
        prismScore: calculations.totalScore,
        size: p.financials.resourcesRemaining,
        resourcesUnit: p.financials.resourcesRemainingUnit,
        status: p.status,
        stage: p.stage,
        innovationType: p.innovationType,
      }];
    });
}

/**
 * The line between low and high reward on the risk-reward diagram: the median of the projects on it,
 * never below $0; null for fewer than two, which have nothing to compare. A PrismOS convention:
 * Cooper's diagram names the quadrants but prints no boundary.
 */
export function rewardLine(rewards: readonly number[]): number | null {
  if (rewards.length < 2) return null;
  const sorted = rewards.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  const median = Number.isInteger(middle) ? (sorted[middle - 1]! + sorted[middle]!) / 2 : sorted[Math.floor(middle)]!;
  return Math.max(0, median);
}

export type Quadrant = 'Pearl' | 'Oyster' | 'Bread & Butter' | 'White Elephant';

/** Ps from this whole percent up is the likely half of the diagram. A PrismOS convention. */
export const LIKELY_PS = 50;

/**
 * A project's quadrant: likely or not on the Ps the screen shows (49.6 shows 50% and is likely), and
 * high or low reward against `line`, the line itself being high. Null for a project that loses value
 * on average: none of the four names fits one, least of all Pearl or Bread & Butter.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (Risk-Reward bubble diagram, Ch. 5)
 */
export function quadrantOf({ x: ps, y: reward, ecv }: { x: number; y: number; ecv: number }, line: number): Quadrant | null {
  if (ecv < 0) return null;
  const high = reward > 0 && reward >= line;
  if (Math.round(ps) >= LIKELY_PS) return high ? 'Pearl' : 'Bread & Butter';
  return high ? 'Oyster' : 'White Elephant';
}

// ---------------------------------------------------------------------------
// 7. generatePortfolioKpis
// ---------------------------------------------------------------------------

/**
 * Generates the top-level portfolio KPI summary card data.
 *
 *   activeProjects     — count of active projects (isActiveProject)
 *   totalPipelineValue — sum of ECV across active projects
 *   avgPs              — mean Ps (%) across active product projects (not AI adoption, S-12) with a complete (7 of 7) PRISM evaluation; null when none
 *   scoredProjects     — how many projects that mean rests on
 *   lowPsCount         — of those, Ps < 40 (i.e. < 40%) — PrismOS UX threshold, not Cooper-published
 *   valuedProjects     — the active projects with an ECV, which totalPipelineValue adds
 *   redFlags, onHold   — active projects with that status
 *   pendingIdeas       — ideas with status 'submitted' or 'under-review'
 *   aiAdoptionProjects — active AI-adoption projects, counted in activeProjects but left out of the Ps figures
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (constituent metrics)
 * @see docs/research/04-portfolio-management.md (KPI assembly + risk-band rationale)
 */
export function generatePortfolioKpis(
  projects: PrismProject[],
  ideas: IdeaModel[],
): {
  activeProjects: number;
  totalPipelineValue: number;
  avgPs: number | null;
  scoredProjects: number;
  lowPsCount: number;
  valuedProjects: number;
  redFlags: number;
  onHold: number;
  pendingIdeas: number;
  aiAdoptionProjects: number;
} {
  const allActive = projects.filter(isActiveProject);
  const aiAdoptionProjects = allActive.length - allActive.filter(isProductProject).length;

  const activeProjects = allActive.length;
  const totalPipelineValue = allActive.reduce((s, p) => s + (p.financials.ecv ?? 0), 0);

  // Ps (0-100) from each complete current evaluation; null means not 7 of 7. PRISM predicts
  // product success, so AI-adoption projects stay out.
  const psValues = allActive
    .filter(isProductProject)
    .map((p) => currentEvaluation(p)?.calculations.ps ?? null)
    .filter((v): v is number => v !== null);

  const avgPs =
    psValues.length === 0
      ? null
      : psValues.reduce((s, v) => s + v, 0) / psValues.length;

  // The low Ps band, read as shown (a whole percent): 39.6 reads 40% and is not in it.
  const lowPsCount = psValues.filter((ps) => psBand(ps) === 'low').length;

  const pendingIdeas = ideas.filter(
    (i) => i.status === 'submitted' || i.status === 'under-review',
  ).length;

  return {
    activeProjects,
    totalPipelineValue,
    avgPs,
    scoredProjects: psValues.length,
    lowPsCount,
    valuedProjects: allActive.filter((p) => p.financials.ecv !== null).length,
    redFlags: allActive.filter((p) => p.status === 'red-flag').length,
    onHold: allActive.filter((p) => p.status === 'on-hold').length,
    pendingIdeas,
    aiAdoptionProjects,
  };
}

/**
 * ECV by end market for active product projects. A project's ECV is split evenly
 * across its end markets, so the markets add up to the pipeline total.
 * `excluded` counts active product projects with no ECV yet (Gate 1) or no end market;
 * AI-adoption projects (S-12) are left out without being counted here.
 */
export function calculateEcvByEndMarket(projects: PrismProject[]): {
  markets: { market: EndMarket; ecv: number; projectCount: number }[];
  excluded: number;
} {
  const byMarket = new Map<EndMarket, { ecv: number; projectCount: number }>();
  let excluded = 0;
  for (const project of projects.filter((p) => isActiveProject(p) && isProductProject(p))) {
    const { ecv } = project.financials;
    const markets = project.endMarkets ?? [];
    if (ecv === null || markets.length === 0) {
      excluded += 1;
      continue;
    }
    for (const market of markets) {
      const entry = byMarket.get(market) ?? { ecv: 0, projectCount: 0 };
      byMarket.set(market, { ecv: entry.ecv + ecv / markets.length, projectCount: entry.projectCount + 1 });
    }
  }
  const markets = Array.from(byMarket, ([market, entry]) => ({ market, ...entry }));
  return { markets: markets.sort((a, b) => b.ecv - a.ecv), excluded };
}
