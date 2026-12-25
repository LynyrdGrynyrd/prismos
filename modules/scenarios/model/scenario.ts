import * as z from '@/shared/lib/zod';
import type { PrismProject } from '@/modules/projects/model';

export const ScenarioSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  /** Project IDs included in this scenario. */
  includedProjectIds: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

/** A scenario's totals, computed from the projects it includes; never stored. */
export interface ScenarioResult {
  /** Aggregate ECV of included projects. */
  totalEcv: number;
  /** Dollars still to be spent on the included projects. */
  totalResources: number;
  /** Portfolio-level PI: total ECV / resources remaining, over the included projects with an ECV. */
  portfolioPi: number | null;
  /** Number of active projects in scenario. */
  projectCount: number;
  /** Included projects with no ECV (Gate 1, AI adoption), which the portfolio PI leaves out. */
  projectsWithoutEcv: number;
  /** Included projects that count their resources in person-days, which totalResources and the portfolio PI leave out. */
  projectsInPersonDays: number;
  /** Included projects with a stored fuzzy pay-off. */
  projectsWithPayoff: number;
  /** Over those projects: their option values added, their success factors averaged. */
  aggregateRov: number | null;
  meanSuccessFactor: number | null;
}

/** How a scenario's totals differ from the baseline's. */
export interface ScenarioDelta {
  deltaEcv: number;
  deltaPi: number | null;
  deltaProjectCount: number;
  deltaResources: number;
  deltaRov: number | null;
}

/** What a scenario asks of one project. */
export interface ScenarioDecision {
  project: PrismProject;
  /** `not-valued`: left out, but nobody can say yet what it is worth, so leaving it out is no verdict. */
  decision: 'fund' | 'hold' | 'not-valued';
  /** Whether it changes where the project stands: funding one on hold, or holding one that runs. */
  changes: boolean;
  /** Why its value cannot be compared (`noRank`), or null when it can. */
  notValued: string | null;
}
