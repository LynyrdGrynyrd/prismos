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
import { GateDecisionModelSchema } from './gate';
import type { GateDecisionModel } from './gate';
import { StoredFuzzyPayoffSchema } from './fuzzy-payoff';
import type { StoredFuzzyPayoff } from './fuzzy-payoff';
import { StoredMonteCarloSchema } from './monte-carlo';
import type { StoredMonteCarlo } from './monte-carlo';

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

/**
 * Financial model for a PrismOS project.
 *
 * CRITICAL PROBABILITY NAMING:
 *   Pc  = probabilityCommercialSuccess  — market success GIVEN technical success (ECV input)
 *   Ps  = probabilityOverallSuccess     — Pc × Pt = PRISM output (DERIVED, do not set directly)
 *   Pt  = probabilityTechnicalSuccess   — Pd × Pv (DERIVED)
 *   Pd  = probabilityDevelopmentSuccess — development stage success
 *   Pv  = probabilityValidationSuccess  — testing/validation stage success
 *   Pf  = probabilityFeasibilitySuccess — feasibility/scoping stage success
 *
 * Pc ≠ Ps. NEVER plug prismCalculations.ps (which is Ps) into a field that expects Pc.
 * That mistake produces a ~2× ECV error.
 *
 * Pc is also called Pcs (alias) in some Cooper papers.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const ProjectFinancialsSchema = z.object({
  /** D = total development cost. */
  devCost: z.number().min(0),
  /** C = commercialization/launch cost. */
  commercializationCost: z.number().min(0),
  /**
   * V = testing & validation cost.
   * Separate from D to enable gate-specific ECV formulas (G3, G4).
   */
  validationCost: z.number().min(0),
  /**
   * F = feasibility/scoping cost.
   * Separate from D to enable Gate 2 ECV formula.
   */
  feasibilityCost: z.number().min(0),
  /**
   * Discount rate for PV calculation.
   * Use risk-free rate, NOT WACC — Cooper specifies probabilities carry the risk.
   * Expressed as decimal: 0.05 = 5%.
   */
  discountRate: z.number().min(0).max(1),
  /** Annual cash flow projections. Year 0 = launch year. */
  cashFlows: z.array(z.object({ year: z.number().int(), amount: z.number() })),

  // -------------------------------------------------------------------------
  // ECV probability inputs
  // CRITICAL: See JSDoc above for Pc vs Ps disambiguation.
  // -------------------------------------------------------------------------

  /**
   * Pf = probability of feasibility/scoping success (0-1).
   * Used in Gate 2 ECV formula.
   * Required if gateNumber === 2.
   */
  probabilityFeasibilitySuccess: z.number().min(0).max(1),
  /**
   * Pd = probability of development success (0-1).
   * Used in Gate 2 and Gate 3 ECV formulas.
   */
  probabilityDevelopmentSuccess: z.number().min(0).max(1),
  /**
   * Pv = probability of validation/testing success (0-1).
   * Used in Gate 2, 3, and 4 ECV formulas.
   */
  probabilityValidationSuccess: z.number().min(0).max(1),
  /**
   * Pc = probability of commercial success GIVEN technical success (0-1).
   * ALIAS: Pcs = Pc.
   *
   * WARNING: This is NOT Ps (overall success probability).
   * Ps = Pc × Pt is the PRISM output stored in prismCalculations.ps.
   * Do NOT confuse: plugging Ps here causes a ~2× ECV error.
   *
   * Used in Gate 2, 3, 4, and 5 ECV formulas.
   */
  probabilityCommercialSuccess: z.number().min(0).max(1),

  // -------------------------------------------------------------------------
  // Derived probabilities — computed, not entered directly by user
  // -------------------------------------------------------------------------

  /**
   * Pt = Pd × Pv = probability of technical success (DERIVED, not entered).
   * Computed by calculateTechProbability() in lib/financial-calculator.ts.
   * Cached here for display and audit.
   */
  probabilityTechnicalSuccess: z.number().min(0).max(1).optional(),
  /**
   * Ps = Pc × Pt = overall probability of success (DERIVED, not entered).
   * Computed from probabilityCommercialSuccess × probabilityTechnicalSuccess.
   *
   * NOTE: This should match prismCalculations.ps when PRISM has been run.
   * If they diverge, the PRISM value takes precedence for display.
   */
  probabilityOverallSuccess: z.number().min(0).max(1).optional(),

  // -------------------------------------------------------------------------
  // Resource tracking — PI uses remaining, not total
  // -------------------------------------------------------------------------

  /**
   * Investment yet to be made to complete the project.
   * Cooper specifies PI = ECV / resourcesRemaining (NOT total budget).
   * Use this field in PI calculations — NEVER divide ECV by total devCost.
   */
  resourcesRemaining: z.number().min(0),
  /** Unit for resourcesRemaining. */
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),

  // -------------------------------------------------------------------------
  // Agile ECV inputs
  // -------------------------------------------------------------------------

  /** N = planned number of sprints/iterations. Used only for agile ECV variant. */
  plannedIterations: z.number().int().min(1).optional(),

  // -------------------------------------------------------------------------
  // Derived outputs (computed and cached for display)
  // -------------------------------------------------------------------------

  /** PV = present value of cash flows. Computed from cashFlows + discountRate. */
  pv: z.number(),
  /**
   * Gate-specific ECV (formula varies by project.gateNumber).
   * Null at Gate 1: too early for ECV, the PRISM scorecard stands alone.
   * Never use a single "standard" ECV formula across all gates.
   */
  ecv: z.number().nullable(),
  /** Two-factor ECV: ECV = [(PV × Pcs - C) × Pts] - D */
  ecvTwoFactor: z.number().optional(),
  /** Agile ECV with RM-Factor (N-iteration model). */
  ecvAgile: z.number().optional(),
  /** Risk-Return ratio: (P × R - C) / C */
  riskReturnRatio: z.number().optional(),
  /**
   * Productivity Index: ECV / resourcesRemaining.
   * Cooper specifies investment YET TO BE MADE, not total budget.
   * Used for portfolio ranking — highest PI projects get priority.
   */
  productivityIndex: z.number().optional(),
  /** NPVI contribution: % of annual sales from new products launched in last 5 years. */
  npvi: z.number().optional(),
  /** Planned cost per stage (stage name → planned cost in dollars). */
  plannedCostByStage: z.record(z.string(), z.number()).optional(),
  /** Actual cost per stage (stage name → actual cost in dollars). */
  actualCostByStage: z.record(z.string(), z.number()).optional(),
  /** Free-text note explaining any budget variance. */
  budgetVarianceNote: z.string().optional(),
  /** Fuzzy payoff analysis: three-point NPV estimate (pessimistic, most-likely, optimistic). */
  fuzzyPayoff: StoredFuzzyPayoffSchema.optional(),
  /** Monte Carlo simulation summary: config + P10/P50/P90 (no raw samples stored). */
  monteCarlo: StoredMonteCarloSchema.optional(),
});

export interface ProjectFinancials {
  devCost: number;
  commercializationCost: number;
  validationCost: number;
  feasibilityCost: number;
  discountRate: number;
  cashFlows: { year: number; amount: number }[];

  // Probability inputs
  probabilityFeasibilitySuccess: number;
  probabilityDevelopmentSuccess: number;
  probabilityValidationSuccess: number;
  /**
   * Pc = probability of commercial success GIVEN technical success (0-1).
   * ALIAS: Pcs = Pc.
   * WARNING: Pc ≠ Ps. Do NOT confuse with probabilityOverallSuccess.
   */
  probabilityCommercialSuccess: number;

  // Derived probabilities
  /** Pt = Pd × Pv (DERIVED). */
  probabilityTechnicalSuccess?: number;
  /** Ps = Pc × Pt (DERIVED). WARNING: Ps ≠ Pc. */
  probabilityOverallSuccess?: number;

  // Resource tracking
  /** Investment yet to be made. PI = ECV / resourcesRemaining. NEVER use total budget. */
  resourcesRemaining: number;
  resourcesRemainingUnit: 'dollars' | 'person-days';

  // Agile inputs
  plannedIterations?: number;

  // Derived outputs
  pv: number;
  /** Null at Gate 1 (too early for ECV). */
  ecv: number | null;
  ecvTwoFactor?: number;
  ecvAgile?: number;
  riskReturnRatio?: number;
  /** PI = ECV / resourcesRemaining. NEVER divide by total devCost. */
  productivityIndex?: number;
  npvi?: number;
  /** Planned cost per stage (stage name → planned cost in dollars). */
  plannedCostByStage?: Record<string, number>;
  /** Actual cost per stage (stage name → actual cost in dollars). */
  actualCostByStage?: Record<string, number>;
  /** Free-text note explaining any budget variance. */
  budgetVarianceNote?: string;
  /** Fuzzy payoff analysis: three-point NPV estimate (pessimistic, most-likely, optimistic). */
  fuzzyPayoff?: StoredFuzzyPayoff;
  /** Monte Carlo simulation summary: config + P10/P50/P90 (no raw samples stored). */
  monteCarlo?: StoredMonteCarlo;
}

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
export type { GateDecisionModel } from './gate';
