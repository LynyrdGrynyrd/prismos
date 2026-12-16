import { z } from '@/shared/lib/zod';

export const ScenarioSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  /** Project IDs included in this scenario. */
  includedProjectIds: z.array(z.string()),
  /** Resource capacity constraint (dollars or FTEs). */
  resourceConstraint: z.number().min(0).exactOptional(),
  resourceUnit: z.enum(['dollars', 'person-days']).exactOptional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

/** A scenario's totals, computed from the projects it includes; never stored. */
export interface ScenarioResult {
  /** Aggregate ECV of included projects. */
  totalEcv: number;
  /** Aggregate resources remaining for included projects. */
  totalResources: number;
  /** Portfolio-level PI: total ECV / resources remaining, over the included projects with an ECV. */
  portfolioPi: number | null;
  /** Innovation type balance: { incremental: N, adjacent: N, transformational: N }. */
  innovationBalance: Record<string, number>;
  /** Number of active projects in scenario. */
  projectCount: number;
  /** Included projects with no ECV (Gate 1, AI adoption), which the portfolio PI leaves out. */
  projectsWithoutEcv: number;
  /** Projects excluded from baseline. */
  excludedProjectIds: string[];
  /** If FPOM data available: aggregate ROV, weighted success factor. */
  aggregateRov: number | null;
  weightedSuccessFactor: number | null;
}

/** How a scenario's totals differ from the baseline's. */
export interface ScenarioDelta {
  deltaEcv: number;
  deltaPi: number | null;
  deltaProjectCount: number;
  deltaResources: number;
  deltaRov: number | null;
}
