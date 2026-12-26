/**
 * A project's risk register: each risk rated on a 3 × 3 grid of likelihood by impact.
 *
 * The grid and its bands are Pippin's convention, not Cooper's. Severity is the product of the two
 * levels (low 1, medium 2, high 3): High from 6, Medium at 3 or 4, Low below.
 */

import * as z from '@/shared/lib/zod';
import { RiskLevelSchema, type RiskLevel } from './prism-evaluation';

export const RiskCategorySchema = z.enum([
  'technical',
  'market',
  'manufacturing',
  'supply',
  'regulatory',
  'financial',
  'schedule',
  'other',
]);
export type RiskCategory = z.output<typeof RiskCategorySchema>;

export const RiskStatusSchema = z.enum(['open', 'closed']);
export type RiskStatus = z.output<typeof RiskStatusSchema>;

export const ProjectRiskSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: RiskCategorySchema,
  likelihood: RiskLevelSchema,
  impact: RiskLevelSchema,
  /** Who answers for it. */
  owner: z.string().exactOptional(),
  mitigation: z.string().exactOptional(),
  /** YYYY-MM-DD: when it is next looked at. */
  reviewDate: z.iso.date().exactOptional(),
  status: RiskStatusSchema,
  /** The name of the token an AI agent added it with; absent for one a person added. */
  agent: z.string().exactOptional(),
  /** ISO 8601. */
  createdAt: z.string(),
});
export type ProjectRisk = z.output<typeof ProjectRiskSchema>;

const LEVEL_SCORE: Record<RiskLevel, number> = { low: 1, medium: 2, high: 3 };

/** Likelihood × impact, 1 to 9. */
export function riskSeverity(risk: Pick<ProjectRisk, 'likelihood' | 'impact'>): number {
  return LEVEL_SCORE[risk.likelihood] * LEVEL_SCORE[risk.impact];
}

/** The band a risk's severity falls in: High from 6, Medium at 3 or 4, Low below. */
export function riskBand(risk: Pick<ProjectRisk, 'likelihood' | 'impact'>): RiskLevel {
  const severity = riskSeverity(risk);
  return severity >= 6 ? 'high' : severity >= 3 ? 'medium' : 'low';
}

/** Most severe first; a tie goes to the higher impact, then the older risk. */
function bySeverity(a: ProjectRisk, b: ProjectRisk): number {
  return riskSeverity(b) - riskSeverity(a) || LEVEL_SCORE[b.impact] - LEVEL_SCORE[a.impact] || a.createdAt.localeCompare(b.createdAt);
}

/** The open risks, most severe first; a tie goes to the higher impact, then the older risk. */
export function openRisksBySeverity(risks: readonly ProjectRisk[]): ProjectRisk[] {
  return risks.filter((risk) => risk.status === 'open').sort(bySeverity);
}

/** Every open risk of these projects with its project, most severe first, in the same order as one project's. */
export function openRisksAcross<P extends { risks?: readonly ProjectRisk[] }>(projects: readonly P[]): { project: P; risk: ProjectRisk }[] {
  return projects
    .flatMap((project) => (project.risks ?? []).filter((risk) => risk.status === 'open').map((risk) => ({ project, risk })))
    .sort((a, b) => bySeverity(a.risk, b.risk));
}

/** What a person enters for a risk; the register adds its status and date. */
export type RiskFields = Omit<ProjectRisk, 'id' | 'status' | 'agent' | 'createdAt'>;

/** A new open risk, without its id: the caller makes one, as for a customer qualification. */
export function newRisk(fields: RiskFields, now: string): Omit<ProjectRisk, 'id'> {
  return { ...fields, status: 'open', createdAt: now };
}
