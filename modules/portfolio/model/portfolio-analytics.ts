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
import { isActiveProject } from '@/modules/projects/model';
import type { Okr, StrategicBucket } from './prism-portfolio';
import type { IdeaModel } from '@/modules/ideas/model';

// ---------------------------------------------------------------------------
// 1. calculateBucketAllocation
// ---------------------------------------------------------------------------

/**
 * Groups active projects into strategic buckets and computes actual vs. target
 * allocation percentages.
 *
 * Matching: bucket.name.toLowerCase() is compared to project.innovationType.
 * e.g. bucket "Incremental" → matches innovationType 'incremental'.
 * Projects whose innovationType does not match any bucket name are excluded
 * from allocation totals (logged nowhere — pure function).
 *
 * ECV-based allocation: actual % = bucketTotalEcv / portfolioTotalEcv.
 * When portfolioTotalEcv is 0 (or all ECVs are negative summing to 0),
 * actual % falls back to count-based allocation.
 *
 * @see Cooper, R.G. (2024). "Strategic Buckets." PDMA.
 */
export function calculateBucketAllocation(
  projects: PrismProject[],
  buckets: StrategicBucket[],
): {
  bucketId: string;
  bucketName: string;
  targetPercent: number;
  actualPercent: number;
  projectCount: number;
  totalEcv: number;
}[] {
  const active = projects.filter(isActiveProject);

  // Build a lookup: normalised bucket name → bucket
  const bucketByType = new Map<string, StrategicBucket>();
  for (const b of buckets) {
    bucketByType.set(b.name.toLowerCase(), b);
  }

  // Accumulate per-bucket stats
  const countMap = new Map<string, number>();
  const ecvMap = new Map<string, number>();
  for (const b of buckets) {
    countMap.set(b.id, 0);
    ecvMap.set(b.id, 0);
  }

  for (const project of active) {
    const bucket = bucketByType.get(project.innovationType.toLowerCase());
    if (!bucket) continue;
    countMap.set(bucket.id, (countMap.get(bucket.id) ?? 0) + 1);
    ecvMap.set(bucket.id, (ecvMap.get(bucket.id) ?? 0) + (project.financials.ecv ?? 0));
  }

  // Portfolio total ECV (only buckets that matched)
  const portfolioTotalEcv = Array.from(ecvMap.values()).reduce((s, v) => s + v, 0);
  const useCountFallback = portfolioTotalEcv === 0;
  // Projects in a bucket, the same set the ECV total covers.
  const totalCount = Array.from(countMap.values()).reduce((s, n) => s + n, 0);

  return buckets.map((b) => {
    const bucketEcv = ecvMap.get(b.id) ?? 0;
    const bucketCount = countMap.get(b.id) ?? 0;
    let actualPercent: number;
    if (useCountFallback) {
      actualPercent = totalCount === 0 ? 0 : (bucketCount / totalCount) * 100;
    } else {
      actualPercent = (bucketEcv / portfolioTotalEcv) * 100;
    }
    return {
      bucketId: b.id,
      bucketName: b.name,
      targetPercent: b.targetAllocationPercent,
      actualPercent,
      projectCount: bucketCount,
      totalEcv: bucketEcv,
    };
  });
}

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
 * Computes gate health metrics across ALL gate decisions in ALL projects.
 *
 * - killRate: proportion of decisions that resulted in 'kill' or 'recycle'
 * - avgMustMeetPassRate: mean pass rate of must-meet criteria across all decisions
 * - gatesWithTeeth: killRate > 0.20 — PrismOS heuristic; the "gates with teeth"
 *   concept (Cooper & Edgett 2012, "Best Practices in the Idea-to-Launch Process")
 *   describes the principle, but the 20% numeric threshold is a PrismOS UX choice
 *   not a published Cooper number.
 *
 * Projects with no gate decisions do not contribute to any metric.
 *
 * @see Cooper, R.G. & Edgett, S.J. (2012). "Best Practices in the Idea-to-Launch Process." Stage-Gate International / PDMA.
 * @see docs/research/03-stage-gate-process.md §"Kill Rates and Portfolio Health"
 */
export function calculateGateHealth(projects: PrismProject[]): {
  totalGates: number;
  killRate: number;
  avgMustMeetPassRate: number;
  gatesWithTeeth: boolean;
} {
  const allDecisions = projects.flatMap((p) => p.gateDecisions);
  const totalGates = allDecisions.length;

  if (totalGates === 0) {
    return { totalGates: 0, killRate: 0, avgMustMeetPassRate: 0, gatesWithTeeth: false };
  }

  const killCount = allDecisions.filter(
    (d) => d.decision === 'kill' || d.decision === 'recycle',
  ).length;
  const killRate = killCount / totalGates;

  // Must-meet pass rate per decision: (number of criteria met) / (total criteria)
  const passRates = allDecisions
    .filter((d) => d.mustMeetCriteria.length > 0)
    .map((d) => {
      const metCount = d.mustMeetCriteria.filter((c) => c.met).length;
      return metCount / d.mustMeetCriteria.length;
    });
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
 * Extracts ECV snapshots from gate decisions for a single project, returning
 * a chronological time series suitable for charting.
 *
 * Only gate decisions that have an ecvSnapshot with a non-null ECV value are
 * included. Results are sorted by gate number ascending (earliest gate first).
 *
 * Note: PrismOS visualization concept. Cooper has not published a "Dynamic ECV"
 * paper; the underlying ECV-per-gate snapshot pattern is implied by the
 * gate-specific ECV formulas (see Cooper 2023 PDMA).
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. (gate-specific ECV)
 */
export function buildEcvTimeSeries(
  project: PrismProject,
): { gate: number; date: string; ecv: number }[] {
  return project.gateDecisions
    .filter(
      (d): d is typeof d & { ecvSnapshot: NonNullable<typeof d.ecvSnapshot> } =>
        d.ecvSnapshot != null && d.ecvSnapshot.ecv != null,
    )
    .map((d) => ({
      gate: d.ecvSnapshot.gateNumber,
      date: d.ecvSnapshot.capturedAt,
      ecv: d.ecvSnapshot.ecv as number,
    }))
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
 *   color = status
 *   prismScore = PRISM total score (0-100), for the tooltip
 *
 * Only active projects that have both a PRISM evaluation and an ECV are plotted:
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
  color: string;
  stage: string;
  innovationType: string;
}[] {
  // status → color (Dark Horse Visualization: reserve color for status signal)
  const STATUS_COLORS: Record<string, string> = {
    active: '#6B7280',    // gray-500 — neutral default
    'on-hold': '#F59E0B', // amber-500 — caution
    'red-flag': '#EF4444', // red-500 — danger
    killed: '#9CA3AF',    // gray-400 — muted
    completed: '#10B981', // emerald-500 — success
  };

  return projects
    .filter(isActiveProject)
    .flatMap((p) => {
      const ecv = p.financials.ecv;
      // Latest evaluation = last in array (assumed chronological order)
      const calculations = p.prismEvaluations.at(-1)?.calculations;
      if (ecv === null || !calculations) return [];

      return [{
        id: p.id,
        name: p.name,
        x: calculations.ps,
        y: ecv,
        prismScore: calculations.totalScore,
        size: p.financials.resourcesRemaining,
        resourcesUnit: p.financials.resourcesRemainingUnit,
        status: p.status,
        color: STATUS_COLORS[p.status] ?? '#6B7280', // gray-500 fallback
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
 *   avgPs              — mean Ps (%) across active projects that have a PRISM evaluation
 *   highRiskCount      — active projects with Ps < 40 (i.e. < 40%) — PrismOS UX threshold, not Cooper-published
 *   pendingIdeas       — ideas with status 'submitted' or 'under-review'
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
  avgPs: number;
  highRiskCount: number;
  pendingIdeas: number;
  aboveThreshold: number;
  belowThreshold: number;
} {
  const allActive = projects.filter(isActiveProject);

  const activeProjects = allActive.length;
  const totalPipelineValue = allActive.reduce((s, p) => s + (p.financials.ecv ?? 0), 0);

  // Ps from latest PRISM evaluation (calculations.ps is 0-100)
  const psValues = allActive
    .map((p) => {
      if (p.prismEvaluations.length === 0) return null;
      const latest = p.prismEvaluations[p.prismEvaluations.length - 1];
      return latest?.calculations?.ps ?? null;
    })
    .filter((v): v is number => v !== null);

  const avgPs =
    psValues.length === 0
      ? 0
      : psValues.reduce((s, v) => s + v, 0) / psValues.length;

  // High risk: Ps < 40 (%)
  const highRiskCount = psValues.filter((ps) => ps < 40).length;

  // Threshold breakdown: Ps >= 50% = above, < 50% = below
  const aboveThreshold = psValues.filter((ps) => ps >= 50).length;
  const belowThreshold = psValues.filter((ps) => ps < 50).length;

  const pendingIdeas = ideas.filter(
    (i) => i.status === 'submitted' || i.status === 'under-review',
  ).length;

  return { activeProjects, totalPipelineValue, avgPs, highRiskCount, pendingIdeas, aboveThreshold, belowThreshold };
}

/**
 * ECV by end market for active projects. A project's ECV is split evenly
 * across its end markets, so the markets add up to the pipeline total.
 * `excluded` counts active projects with no ECV yet (Gate 1) or no end market.
 */
export function calculateEcvByEndMarket(projects: PrismProject[]): {
  markets: { market: EndMarket; ecv: number; projectCount: number }[];
  excluded: number;
} {
  const byMarket = new Map<EndMarket, { ecv: number; projectCount: number }>();
  let excluded = 0;
  for (const project of projects.filter(isActiveProject)) {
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

/**
 * The active projects linked to each OKR, in settings order, and their ECV
 * (a project with no ECV yet counts as a project and adds $0).
 */
export function calculateOkrCoverage(
  projects: PrismProject[],
  okrs: Okr[],
): { okr: Okr; projectCount: number; ecv: number }[] {
  const active = projects.filter(isActiveProject);
  return okrs.map((okr) => {
    const linked = active.filter((p) => p.okrIds?.includes(okr.id));
    return {
      okr,
      projectCount: linked.length,
      ecv: linked.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0),
    };
  });
}
