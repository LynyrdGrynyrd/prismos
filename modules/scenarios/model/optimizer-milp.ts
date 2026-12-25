/**
 * The exact portfolio optimizer: the set of projects worth the most within the budget, solved as a
 * 0-1 knapsack with YALPS. Ranking by PI (`optimizePortfolio` in scenario-engine.ts) is Cooper's method
 * and the default; it can miss this set, since a project is funded whole or not at all.
 *
 * @see Lorie & Savage (1955). "Three Problems in Rationing Capital." *Journal of Business* 28(4): 229–239.
 * @see Land & Doig (1960). "An Automatic Method of Solving Discrete Programming Problems." *Econometrica* 28: 497–520.
 */

// glpk.js (GPL-3.0) was rejected for MIT-bundle compatibility — see
// docs/architecture/dependency-audit.md.
import { solve } from 'yalps';

import type { PrismProject } from '@/modules/projects/model';
import { isFundable } from './scenario-engine';

/**
 * The ids of the fundable projects whose ECVs add to the most within `budget`; empty when none fits,
 * null when the solver stopped without an answer. A project with nothing left to spend costs the
 * budget nothing.
 */
export function optimizePortfolioExact(projects: readonly PrismProject[], budget: number): string[] | null {
  const fundable = projects.filter(isFundable);
  const result = solve({
    direction: 'maximize',
    objective: 'ecv',
    constraints: { cost: { max: budget } },
    variables: Object.fromEntries(
      fundable.map((p) => [p.id, { ecv: p.financials.ecv, cost: p.financials.resourcesRemaining }]),
    ),
    binaries: true,
  });
  if (result.status !== 'optimal') return null;
  return result.variables.filter(([, value]) => value > 0.5).map(([id]) => id);
}
