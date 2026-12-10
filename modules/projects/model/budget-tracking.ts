import { z } from '@/shared/lib/zod';
export const BudgetVarianceSummarySchema = z.object({
  projectId: z.string(),
  totalPlanned: z.number().nullable(),
  totalActual: z.number().nullable(),
  varianceAbsolute: z.number().nullable(),
  variancePercent: z.number().nullable(),
  status: z.enum(['on-budget', 'over-budget', 'under-budget', 'no-data']),
});
export type BudgetVarianceSummary = z.infer<typeof BudgetVarianceSummarySchema>;
export const PortfolioBudgetHealthSchema = z.object({
  totalPlanned: z.number(),
  totalActual: z.number(),
  overBudgetCount: z.number().int(),
  underBudgetCount: z.number().int(),
  onBudgetCount: z.number().int(),
  noDataCount: z.number().int(),
  portfolioVariancePercent: z.number().nullable(),
});
export type PortfolioBudgetHealth = z.infer<typeof PortfolioBudgetHealthSchema>;
