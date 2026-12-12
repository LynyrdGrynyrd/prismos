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
import { currentEvaluation, isActiveProject, isPrismComplete, isProductProject } from '@/modules/projects/model';
import type { IdeaModel } from '@/modules/ideas/model';
import type { GateReviewRecord } from '@/modules/gates/model';

// ---------------------------------------------------------------------------
// 2. rankByProductivityIndex
// ---------------------------------------------------------------------------

/**
 * Ranks active projects by Productivity Index (PI = ECV / resourcesRemaining)
 * in descending order.
 *
 * Projects with null PI (resourcesRemaining === 0, or productivityIndex not
 * computed) are ranked last, in their original order relative to each other.
 *
 * Cooper's PI rule: highest PI projects get resource priority.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function rankByProductivityIndex(projects: PrismProject[]): {
  projectId: string;
  projectName: string;
  pi: number | null;
  rank: number;
}[] {
  const active = projects.filter(isActiveProject);

  const withPi = active.map((p) => {
    const pi =
      p.financials.productivityIndex != null
        ? p.financials.productivityIndex
        : p.financials.ecv !== null && p.financials.resourcesRemaining > 0
          ? p.financials.ecv / p.financials.resourcesRemaining
          : null;
    return { projectId: p.id, projectName: p.name, pi };
  });

  // Stable sort: non-null PI descending, then nulls last (preserving order)
  const sorted = [...withPi].sort((a, b) => {
    if (a.pi === null && b.pi === null) return 0;
    if (a.pi === null) return 1;
    if (b.pi === null) return -1;
    return b.pi - a.pi;
  });

  return sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

// ---------------------------------------------------------------------------
// 3. detectPipelineGridlock
// ---------------------------------------------------------------------------

/**
 * Detects portfolio gridlock — the condition where total resource demand
 * across active projects exceeds available supply.
 *
 * Kill candidates are the lowest-PI active projects whose removal would
 * bring total demand within available supply. They are returned in kill
 * priority order (lowest PI first).
 *
 * Only projects whose resourcesRemainingUnit matches `resourceUnit` are
 * counted against the supply. Unit mismatches are excluded from demand
 * (treated as zero demand for this calculation).
 *
 * @see Cooper, R.G. (2004). "Portfolio Management for New Products." Basic Books.
 * @see docs/research/04-portfolio-management.md — gridlock detection algorithm
 */
export function detectPipelineGridlock(
  projects: PrismProject[],
  availableResources: number,
  resourceUnit: 'dollars' | 'person-days',
): {
  utilization: number;
  overloaded: boolean;
  killCandidates: string[];
  totalDemand: number;
} {
  const active = projects.filter(isActiveProject);

  const unitMatched = active.filter(
    (p) => p.financials.resourcesRemainingUnit === resourceUnit,
  );

  const totalDemand = unitMatched.reduce(
    (sum, p) => sum + p.financials.resourcesRemaining,
    0,
  );

  const utilization = availableResources > 0 ? totalDemand / availableResources : 0;
  const overloaded = totalDemand > availableResources;

  if (!overloaded || availableResources <= 0) {
    return { utilization, overloaded, killCandidates: [], totalDemand };
  }

  // Identify kill candidates: lowest PI first, until demand ≤ supply
  // Build PI list for unit-matched projects
  const ranked = unitMatched
    .map((p) => {
      const pi =
        p.financials.productivityIndex != null
          ? p.financials.productivityIndex
          : p.financials.ecv !== null && p.financials.resourcesRemaining > 0
            ? p.financials.ecv / p.financials.resourcesRemaining
            : null;
      return { id: p.id, pi, demand: p.financials.resourcesRemaining };
    })
    .sort((a, b) => {
      if (a.pi === null && b.pi === null) return 0;
      if (a.pi === null) return -1; // null PI = kill first
      if (b.pi === null) return 1;
      return a.pi - b.pi; // ascending = lowest PI = kill first
    });

  const killCandidates: string[] = [];
  let runningDemand = totalDemand;
  for (const candidate of ranked) {
    if (runningDemand <= availableResources) break;
    killCandidates.push(candidate.id);
    runningDemand -= candidate.demand;
  }

  return { utilization, overloaded, killCandidates, totalDemand };
}

// ---------------------------------------------------------------------------
// 4. calculateGateHealth
// ---------------------------------------------------------------------------

/**
 * Computes gate health metrics across every recorded gate review.
 *
 * - killRate: proportion of decisions that resulted in 'kill' or 'recycle'
 * - avgMustMeetPassRate: mean pass rate of must-meet criteria across all decisions
 * - gatesWithTeeth: killRate > 0.20 — PrismOS heuristic; the "gates with teeth"
 *   concept (Cooper & Edgett 2012, "Best Practices in the Idea-to-Launch Process")
 *   describes the principle, but the 20% numeric threshold is a PrismOS UX choice
 *   not a published Cooper number.
 *
 *
 * @see Cooper, R.G. & Edgett, S.J. (2012). "Best Practices in the Idea-to-Launch Process." Stage-Gate International / PDMA.
 * @see docs/research/03-stage-gate-process.md §"Kill Rates and Portfolio Health"
 */
export function calculateGateHealth(reviews: readonly GateReviewRecord[]): {
  totalGates: number;
  killRate: number;
  avgMustMeetPassRate: number;
  gatesWithTeeth: boolean;
} {
  const totalGates = reviews.length;

  if (totalGates === 0) {
    return { totalGates: 0, killRate: 0, avgMustMeetPassRate: 0, gatesWithTeeth: false };
  }

  const killCount = reviews.filter(
    (d) => d.decision === 'kill' || d.decision === 'recycle',
  ).length;
  const killRate = killCount / totalGates;

  // Must-meet pass rate per decision: (number of criteria met) / (total criteria)
  const passRates = reviews
    .filter((r) => r.mustMeet.length > 0)
    .map((r) => r.mustMeet.filter((c) => c.met).length / r.mustMeet.length);
  const avgMustMeetPassRate =
    passRates.length === 0
      ? 0
      : passRates.reduce((s, r) => s + r, 0) / passRates.length;

  // Cooper benchmark: kill rate > 20% = "gates with teeth"
  const gatesWithTeeth = killRate > 0.2;

  return { totalGates, killRate, avgMustMeetPassRate, gatesWithTeeth };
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
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (gate-specific ECV)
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
 *   y     = ECV ($)
 *   size  = resourcesRemaining (proxy for bubble radius; use sqrt in chart layer)
 *   status (the chart colors a status that needs attention)
 *   prismScore = PRISM total score (0-100), for the tooltip
 *
 * Only active projects that have both a complete (7 of 7) PRISM evaluation and an ECV are plotted:
 * a project without one has no position on that axis, and drawing it at 0 would
 * place it among the White Elephants.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (Risk-Reward bubble diagram, Ch. 5)
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (current gate-specific extensions)
 */
export function generateBubbleChartData(
  projects: PrismProject[],
): {
  id: string;
  name: string;
  x: number;
  y: number;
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
        y: ecv,
        prismScore: calculations.totalScore,
        size: p.financials.resourcesRemaining,
        resourcesUnit: p.financials.resourcesRemainingUnit,
        status: p.status,
        stage: p.stage,
        innovationType: p.innovationType,
      }];
    });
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
 *   highRiskCount      — of those, Ps < 40 (i.e. < 40%) — PrismOS UX threshold, not Cooper-published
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
  highRiskCount: number;
  pendingIdeas: number;
  aboveThreshold: number;
  belowThreshold: number;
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

  // High risk: Ps < 40 (%), as shown (a whole percent): 39.6 reads 40% and is not.
  const highRiskCount = psValues.filter((ps) => Math.round(ps) < 40).length;

  // Threshold breakdown: Ps >= 50% = above, < 50% = below (PrismOS convention, Ps scale, not Cooper's)
  const aboveThreshold = psValues.filter((ps) => ps >= 50).length;
  const belowThreshold = psValues.filter((ps) => ps < 50).length;

  const pendingIdeas = ideas.filter(
    (i) => i.status === 'submitted' || i.status === 'under-review',
  ).length;

  return { activeProjects, totalPipelineValue, avgPs, highRiskCount, pendingIdeas, aboveThreshold, belowThreshold, aiAdoptionProjects };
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
