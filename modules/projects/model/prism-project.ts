/**
 * PrismOS Project types — the core project entity with all Cooper framework fields.
 *
 * This is the authoritative project model for PrismOS. The legacy PIC `Project` type
 * (in project.ts) is preserved for backward compatibility with existing components.
 * New code should use `PrismProject` from this file.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */

import { z } from 'zod';
import { PrismEvaluationModelSchema } from './prism-evaluation';
import type { PrismEvaluationModel } from './prism-evaluation';
import { GateDecisionModelSchema } from './gate-decision';
import type { GateDecisionModel } from './gate-decision';
import { ProjectFinancialsSchema } from '@/modules/financials/model';
import type { ProjectFinancials } from '@/modules/financials/model';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

/**
 * Stage-gate process stage names.
 * Note: "Stage-Gate" is a registered trademark of Stage-Gate International (Robert Cooper's company).
 * Use lowercase "stage-gate process" in descriptive UI text.
 */
export const StageGateStageSchema = z.enum([
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
]);
export type StageGateStage = z.infer<typeof StageGateStageSchema>;

/**
 * Project lifecycle status.
 * 'red-flag' = between-gate escalation protocol (Cooper's "red flag" process).
 */
export const PrismProjectStatusSchema = z.enum([
  'active',
  'on-hold',
  'killed',
  'completed',
  'red-flag',
]);
export type PrismProjectStatus = z.infer<typeof PrismProjectStatusSchema>;

/**
 * Innovation type for strategic bucket allocation.
 * Basis for 70/20/10 or similar allocation targets.
 * @see Cooper, R.G. (2024). Strategic Buckets method. PDMA.
 */
export const InnovationTypeSchema = z.enum([
  'incremental',
  'adjacent',
  'transformational',
  'radical',
]);
export type InnovationType = z.infer<typeof InnovationTypeSchema>;

/**
 * Stage-Gate process variant.
 * - 'full': Full 5-stage process for large/complex projects
 * - 'lite': 3-stage accelerated process for smaller projects
 * - 'xpress': Express path for very low-risk/incremental projects
 * - 'td': Technology Development track (different gate criteria than commercial)
 */
export const ProcessVariantSchema = z.enum(['full', 'lite', 'xpress', 'td']);
export type ProcessVariant = z.infer<typeof ProcessVariantSchema>;

/**
 * Track type affects which gate criteria are applied.
 * Technology Development (TD) projects have different deliverables and gate criteria
 * than commercial projects.
 */
export const TrackTypeSchema = z.enum(['commercial', 'technology-development']);
export type TrackType = z.infer<typeof TrackTypeSchema>;

/**
 * Technology newness axis for the Newness/Risk Matrix.
 * Describes the maturity of the technical approach relative to the company's capabilities.
 */
export const TechnologyNewnessSchema = z.enum(['base', 'familiar', 'new']);
export type TechnologyNewness = z.infer<typeof TechnologyNewnessSchema>;

/**
 * Market newness axis for the Newness/Risk Matrix.
 * Describes the maturity of the target market relative to the company's experience.
 */
export const MarketNewnessSchema = z.enum(['base', 'familiar', 'new']);
export type MarketNewness = z.infer<typeof MarketNewnessSchema>;

// ---------------------------------------------------------------------------
// Commercialization (customer qualification, scale-up, markets, OKRs)
// ---------------------------------------------------------------------------

/** Where a customer stands in qualifying a new grade, in order. */
export const QualificationStageSchema = z.enum([
  'sample-request',
  'lab-trial',
  'plant-trial',
  'spec-approval',
  'first-order',
]);
export type QualificationStage = z.infer<typeof QualificationStageSchema>;

export const LabTrialResultSchema = z.enum(['pending', 'pass', 'fail']);
export type LabTrialResult = z.infer<typeof LabTrialResultSchema>;

export const LabTrialSchema = z.object({
  id: z.string(),
  /** YYYY-MM-DD. */
  date: z.iso.date(),
  /** The grade or formulation trialed. */
  grade: z.string(),
  result: LabTrialResultSchema,
  note: z.string().optional(),
});

export interface LabTrial {
  id: string;
  /** YYYY-MM-DD. */
  date: string;
  /** The grade or formulation trialed. */
  grade: string;
  result: LabTrialResult;
  note?: string;
}

export const CustomerQualificationSchema = z.object({
  id: z.string(),
  customer: z.string(),
  stage: QualificationStageSchema,
  trials: z.array(LabTrialSchema),
});

export interface CustomerQualification {
  id: string;
  customer: string;
  stage: QualificationStage;
  trials: LabTrial[];
}

/** Production scale reached so far, in order. */
export const ScaleUpStageSchema = z.enum(['lab', 'pilot', 'first-production', 'full-scale']);
export type ScaleUpStage = z.infer<typeof ScaleUpStageSchema>;

export const EndMarketSchema = z.enum([
  'packaging',
  'healthcare',
  'transportation',
  'building-construction',
  'consumer',
  'electrical-electronics',
  'industrial',
  'energy',
]);
export type EndMarket = z.infer<typeof EndMarketSchema>;

export const SustainabilityAttributeSchema = z.enum([
  'recycled-content',
  'bio-based',
  'design-for-recycling',
  'lightweighting',
  'energy-efficiency',
  'safer-chemistry',
]);
export type SustainabilityAttribute = z.infer<typeof SustainabilityAttributeSchema>;

// ---------------------------------------------------------------------------
// Team and Stakeholder
// ---------------------------------------------------------------------------

export const PrismTeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** e.g., "Project Leader", "R&D Engineer", "Marketing Lead" */
  role: z.string(),
  /** 0-100 — percentage of their working time allocated to this project. */
  allocationPercent: z.number().min(0).max(100),
});

export interface PrismTeamMember {
  id: string;
  name: string;
  role: string;
  allocationPercent: number;
}

export const PrismStakeholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  influence: z.enum(['high', 'medium', 'low']),
});

export interface PrismStakeholder {
  id: string;
  name: string;
  role: string;
  influence: 'high' | 'medium' | 'low';
}

// ---------------------------------------------------------------------------
// Project Financials
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// Project Canvas
// ---------------------------------------------------------------------------

export const ProjectCanvasSchema = z.object({
  productDescription: z.string().optional(),
  targetMarket: z.string().optional(),
  valueProposition: z.string().optional(),
  technicalApproach: z.string().optional(),
  competitiveLandscape: z.string().optional(),
});
export type ProjectCanvas = z.infer<typeof ProjectCanvasSchema>;

// ---------------------------------------------------------------------------
// Project Charter (PDMA Investment Case template)
// ---------------------------------------------------------------------------

/**
 * Project Charter — long-form PDMA Ch. 8 Investment Case sections.
 * More comprehensive than ProjectCanvas; intended for the formal Gate 3
 * business-case package. Auto-saves like Canvas; exportable as HTML.
 */
export const ProjectCharterSchema = z.object({
  marketProblem: z.string().optional(),
  targetSegment: z.string().optional(),
  proposedSolution: z.string().optional(),
  valueProposition: z.string().optional(),
  estimatedResources: z.string().optional(),
  pathToMarket: z.string().optional(),
  hseNotes: z.string().optional(),
});
export type ProjectCharter = z.infer<typeof ProjectCharterSchema>;

// ---------------------------------------------------------------------------
// PrismProject (core entity)
// ---------------------------------------------------------------------------

/**
 * The PrismOS project entity — all Cooper framework fields included.
 *
 * Key fields that are commonly misused:
 * - gateNumber (1-5): determines WHICH ECV formula applies. Always check before computing ECV.
 * - trl (1-9): Technology Readiness Level. Store as number, not string.
 * - processVariant: gates and criteria differ per variant.
 * - trackType: TD track has different gate criteria than commercial.
 *
 * @see AGENTS.md "Key fields" table.
 */
export const PrismProjectSchema = z.object({
  id: z.string(),
  portfolioId: z.string(),
  name: z.string(),
  description: z.string(),
  /** Current stage-gate stage name. */
  stage: StageGateStageSchema,
  /**
   * Current gate number (1-5).
   * This field determines which ECV formula applies — do NOT ignore.
   * See the gate table in AGENTS.md "Numbers that must be right".
   */
  gateNumber: z.number().int().min(1).max(5),
  innovationType: InnovationTypeSchema,
  /**
   * Project status. 'red-flag' = Cooper's between-gate escalation protocol.
   */
  status: PrismProjectStatusSchema,
  /**
   * Technology Readiness Level (1-9).
   * ALWAYS store as number, not string.
   * TRL 1-3: basic/applied research; TRL 4-6: development; TRL 7-9: demonstration/deployment.
   */
  trl: z.number().int().min(1).max(9),
  /**
   * Stage-Gate process variant. Gates and criteria differ per variant.
   * Do NOT omit — affects gate evaluation logic.
   */
  processVariant: ProcessVariantSchema,
  /**
   * Track type. Technology Development (TD) projects have different gate criteria.
   */
  trackType: TrackTypeSchema,
  /** Project sponsor name or ID. */
  sponsor: z.string(),
  /** Project lead name or ID. */
  lead: z.string(),
  teamMembers: z.array(PrismTeamMemberSchema),
  stakeholders: z.array(PrismStakeholderSchema),
  /**
   * Voice-of-Customer evidence notes backing PRISM Criterion 5 (Customer Need Level) scores.
   * Optional but recommended for credibility.
   */
  vocEvidenceNotes: z.string().optional(),
  /** Technology newness axis for Newness/Risk Matrix classification. */
  technologyNewness: TechnologyNewnessSchema.optional(),
  /** Market newness axis for Newness/Risk Matrix classification. */
  marketNewness: MarketNewnessSchema.optional(),
  /** PRISM evaluation sessions for this project. */
  prismEvaluations: z.array(PrismEvaluationModelSchema),
  financials: ProjectFinancialsSchema,
  gateDecisions: z.array(GateDecisionModelSchema),
  /** Free-form tags for filtering. */
  tags: z.array(z.string()),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
  /** ISO 8601 timestamp when project was archived. Only set when status === 'killed' or 'completed'. */
  archivedAt: z.string().optional(),
  /** ISO 8601 timestamp when project was killed. Only set when status === 'killed'. */
  killedAt: z.string().optional(),
  /** ISO 8601 timestamp when project was completed. Only set when status === 'completed'. */
  completedAt: z.string().optional(),
  /** ISO 8601 timestamp of the last stage change. */
  stageChangedAt: z.string().optional(),
  /** ISO date string (YYYY-MM-DD) for the next gate review meeting. */
  nextGateDate: z.string().optional(),
  /** ISO date string (YYYY-MM-DD) for the target launch/completion date. */
  targetLaunchDate: z.string().optional(),
  /** ISO date string (YYYY-MM-DD) for the actual launch date. Set after project launches. */
  actualLaunchDate: z.string().optional(),
  /** Map of gate number (string key) to projected gate date (ISO date string). */
  projectedGateDates: z.record(z.string(), z.string()).optional(),
  /** Whether the portfolio hit rate target was met for this project. */
  hitRateMet: z.boolean().optional(),
  /** Whether the post-launch review has been completed. */
  postLaunchReviewComplete: z.boolean().optional(),
  canvas: ProjectCanvasSchema.optional(),
  charter: ProjectCharterSchema.optional(),
  /** Customers qualifying this product, each with its lab-trial log. */
  customerQualifications: z.array(CustomerQualificationSchema).optional(),
  /**
   * Manufacturing Readiness Level (1-10), the manufacturing counterpart of TRL.
   * @see U.S. Department of Defense, Manufacturing Readiness Level (MRL) Deskbook.
   */
  mrl: z.number().int().min(1).max(10).optional(),
  scaleUpStage: ScaleUpStageSchema.optional(),
  endMarkets: z.array(EndMarketSchema).optional(),
  sustainability: z.array(SustainabilityAttributeSchema).optional(),
  /** IDs of the portfolio OKRs (settings.okrs) this project serves. */
  okrIds: z.array(z.string()).optional(),
});

export interface PrismProject {
  id: string;
  portfolioId: string;
  name: string;
  description: string;
  stage: StageGateStage;
  /** 1-5. Determines which ECV formula applies — always check before computing ECV. */
  gateNumber: number;
  innovationType: InnovationType;
  status: PrismProjectStatus;
  /** 1-9 Technology Readiness Level. Store as number. */
  trl: number;
  processVariant: ProcessVariant;
  trackType: TrackType;
  sponsor: string;
  lead: string;
  teamMembers: PrismTeamMember[];
  stakeholders: PrismStakeholder[];
  vocEvidenceNotes?: string;
  technologyNewness?: TechnologyNewness;
  marketNewness?: MarketNewness;
  prismEvaluations: PrismEvaluationModel[];
  financials: ProjectFinancials;
  gateDecisions: GateDecisionModel[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
  killedAt?: string;
  completedAt?: string;
  stageChangedAt?: string;
  nextGateDate?: string;
  targetLaunchDate?: string;
  /** ISO date string (YYYY-MM-DD) for the actual launch date. */
  actualLaunchDate?: string;
  /** Gate number (string key) to projected gate date (ISO date string). */
  projectedGateDates?: Record<string, string>;
  /** Whether the portfolio hit rate target was met for this project. */
  hitRateMet?: boolean;
  /** Whether the post-launch review has been completed. */
  postLaunchReviewComplete?: boolean;
  canvas?: ProjectCanvas;
  charter?: ProjectCharter;
  /** Customers qualifying this product, each with its lab-trial log. */
  customerQualifications?: CustomerQualification[];
  /** 1-10 Manufacturing Readiness Level. */
  mrl?: number;
  scaleUpStage?: ScaleUpStage;
  endMarkets?: EndMarket[];
  sustainability?: SustainabilityAttribute[];
  /** IDs of the portfolio OKRs (settings.okrs) this project serves. */
  okrIds?: string[];
}

export type PrismProjectInput = z.infer<typeof PrismProjectSchema>;

// Re-export evaluation and gate model types for convenience
export type { PrismEvaluationModel } from './prism-evaluation';
export type { GateDecisionModel } from './gate-decision';
