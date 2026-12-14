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

export const ScenarioResultSchema = z.object({
  /** Aggregate ECV of included projects. */
  totalEcv: z.number(),
  /** Aggregate resources remaining for included projects. */
  totalResources: z.number(),
  /** Portfolio-level PI: total ECV / resources remaining, over the included projects with an ECV. */
  portfolioPi: z.number().nullable(),
  /** Innovation type balance: { incremental: N, adjacent: N, transformational: N }. */
  innovationBalance: z.record(z.string(), z.number()),
  /** Number of active projects in scenario. */
  projectCount: z.number(),
  /** Included projects with no ECV (Gate 1, AI adoption), which the portfolio PI leaves out. */
  projectsWithoutEcv: z.number(),
  /** Projects excluded from baseline. */
  excludedProjectIds: z.array(z.string()),
  /** If FPOM data available: aggregate ROV, weighted success factor. */
  aggregateRov: z.number().nullable(),
  weightedSuccessFactor: z.number().nullable(),
});
export type ScenarioResult = z.infer<typeof ScenarioResultSchema>;

export const ScenarioDeltaSchema = z.object({
  deltaEcv: z.number(),
  deltaPi: z.number().nullable(),
  deltaProjectCount: z.number(),
  deltaResources: z.number(),
  deltaRov: z.number().nullable(),
});
export type ScenarioDelta = z.infer<typeof ScenarioDeltaSchema>;
