/**
 * Pippin Project types — the core project entity with all Cooper framework fields.
 *
 * This is the authoritative project model for Pippin. The legacy PIC `Project` type
 * (in project.ts) is preserved for backward compatibility with existing components.
 * New code should use `PrismProject` from this file.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */

import * as z from '@/shared/lib/zod';
import { DELIVERABLES_MAX, ProjectDeliverableSchema, StageGateStageSchema, type StageGateStage } from './deliverables';
import { PrismEvaluationModelSchema } from './prism-evaluation';
import { ProjectAssumptionSchema } from './assumptions';
import { GateDiscussionSchema } from './gate-discussion';
import { ProjectRiskSchema } from './risk-register';
import { ProjectFinancialsSchema } from '@/modules/financials/model';

export { StageGateStageSchema, type StageGateStage };

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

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
 * Why a project was killed. The last two say it goes on elsewhere: another firm takes it on for a
 * fee, or it becomes a firm of its own. They are reasons and not statuses because the project has
 * left the portfolio like any killed one, so every rule that leaves a killed project out holds.
 */
export const KillReasonSchema = z.enum(['technical', 'market', 'priorities', 'licensed-out', 'spun-out']);
export type KillReason = z.output<typeof KillReasonSchema>;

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
 * The stage-gate process variant.
 * - 'full': Full 5-stage process for large/complex projects
 * - 'lite': 3-stage accelerated process for smaller projects
 * - 'xpress': Express path for very low-risk/incremental projects
 * - 'td': Technology Development track (different gate criteria than commercial)
 * - 'rapid': Cooper's RAPID process for adopting AI tools (four stages, four gates); the
 *   AI-adoption track runs on it and only on it
 */
export const ProcessVariantSchema = z.enum(['full', 'lite', 'xpress', 'td', 'rapid']);
export type ProcessVariant = z.infer<typeof ProcessVariantSchema>;

/**
 * Track type affects which gate criteria are applied.
 * Technology Development (TD) projects have different deliverables and gate criteria
 * than commercial projects. AI-adoption projects bring an AI tool into the business:
 * they run on RAPID, are scored with SPARK and carry no ECV.
 */
export const TrackTypeSchema = z.enum(['commercial', 'technology-development', 'ai-adoption']);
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
  note: z.string().exactOptional(),
});

export type LabTrial = z.output<typeof LabTrialSchema>;

/** One stage a customer reached, or passed over in a jump (`skipped`). */
export const QualificationStepSchema = z.object({
  stage: QualificationStageSchema,
  /** ISO 8601. Absent for stages reached before the history was kept. */
  at: z.string().exactOptional(),
  skipped: z.boolean(),
});

export const CustomerQualificationSchema = z.object({
  id: z.string(),
  customer: z.string(),
  stage: QualificationStageSchema,
  trials: z.array(LabTrialSchema),
  /** Every stage change, oldest first. Absent on records saved before it was kept. */
  stageHistory: z.array(QualificationStepSchema).exactOptional(),
});

export type CustomerQualification = z.output<typeof CustomerQualificationSchema>;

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

/**
 * How far the product's life-cycle assessment has gone: preliminary at the concept stage, full and
 * updated in development, redone with test data in testing.
 *
 * @see Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation."
 *   IEEE Engineering Management Review 53(5), Table 2.
 */
export const LcaStatusSchema = z.enum(['none', 'preliminary', 'full', 'updated-with-test-data']);
export type LcaStatus = z.output<typeof LcaStatusSchema>;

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

export type PrismTeamMember = z.output<typeof PrismTeamMemberSchema>;

export const PrismStakeholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  influence: z.enum(['high', 'medium', 'low']),
});

export type PrismStakeholder = z.output<typeof PrismStakeholderSchema>;

// ---------------------------------------------------------------------------
// Project Canvas
// ---------------------------------------------------------------------------

export const ProjectCanvasSchema = z.object({
  productDescription: z.string().exactOptional(),
  targetMarket: z.string().exactOptional(),
  valueProposition: z.string().exactOptional(),
  technicalApproach: z.string().exactOptional(),
  competitiveLandscape: z.string().exactOptional(),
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
  marketProblem: z.string().exactOptional(),
  targetSegment: z.string().exactOptional(),
  proposedSolution: z.string().exactOptional(),
  valueProposition: z.string().exactOptional(),
  estimatedResources: z.string().exactOptional(),
  pathToMarket: z.string().exactOptional(),
  hseNotes: z.string().exactOptional(),
});
export type ProjectCharter = z.infer<typeof ProjectCharterSchema>;

// ---------------------------------------------------------------------------
// PrismProject (core entity)
// ---------------------------------------------------------------------------

/**
 * The track decides the scorecard and the ECV policy, the variant the gates: an
 * AI-adoption project runs on RAPID, and only an AI-adoption project does.
 */
export function trackFitsVariant({ trackType, processVariant }: { trackType: TrackType; processVariant: ProcessVariant }): boolean {
  return (trackType === 'ai-adoption') === (processVariant === 'rapid');
}

/**
 * The most characters a project name holds. The schema takes any length, so a stored
 * record over it still loads; inputs stop at it and every save cuts a longer name with `capProjectName`.
 */
export const PROJECT_NAME_MAX = 120;

/** `name` cut to `PROJECT_NAME_MAX` characters, counted by code point so an emoji is never split. */
export function capProjectName(name: string): string {
  const points = Array.from(name);
  return points.length > PROJECT_NAME_MAX ? points.slice(0, PROJECT_NAME_MAX).join('') : name;
}

/**
 * The Pippin project entity — all Cooper framework fields included.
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
   * Absent until someone sets it: a default would read as a claim.
   */
  trl: z.number().int().min(1).max(9).exactOptional(),
  /**
   * The stage-gate process variant. Gates and criteria differ per variant.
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
  vocEvidenceNotes: z.string().exactOptional(),
  /** Technology newness axis for Newness/Risk Matrix classification. */
  technologyNewness: TechnologyNewnessSchema.exactOptional(),
  /** Market newness axis for Newness/Risk Matrix classification. */
  marketNewness: MarketNewnessSchema.exactOptional(),
  /** PRISM evaluation sessions for this project. */
  prismEvaluations: z.array(PrismEvaluationModelSchema),
  financials: ProjectFinancialsSchema,
  /** Free-form tags for filtering. */
  tags: z.array(z.string()),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
  /** ISO 8601 timestamp when project was killed. Only set when status === 'killed'. */
  killedAt: z.string().exactOptional(),
  /** Why it was killed, as known now: a buyer can turn up after the Kill. Absent on one killed before it was asked, or by a CSV. */
  killReason: KillReasonSchema.exactOptional(),
  /** ISO 8601 timestamp when project was completed. Only set when status === 'completed'. */
  completedAt: z.string().exactOptional(),
  /** YYYY-MM-DD, the day work on the project began; absent counts from `createdAt` (`projectStart`). */
  startDate: z.iso.date().exactOptional(),
  /** ISO 8601 timestamp of the last stage change. */
  stageChangedAt: z.string().exactOptional(),
  /** ISO date string (YYYY-MM-DD) for the next gate review meeting. */
  nextGateDate: z.string().exactOptional(),
  /** YYYY-MM-DD, when a gate review was requested between gates; the next recorded decision clears it. */
  gateReviewRequestedAt: z.iso.date().exactOptional(),
  gateDiscussion: GateDiscussionSchema.exactOptional(),
  /** External document links tied to each stage/gate. */
  deliverables: z.array(ProjectDeliverableSchema).max(DELIVERABLES_MAX).exactOptional(),
  /** ISO date string (YYYY-MM-DD) for the target launch/completion date. */
  targetLaunchDate: z.string().exactOptional(),
  /** ISO date string (YYYY-MM-DD) for the actual launch date. Set after project launches. */
  actualLaunchDate: z.string().exactOptional(),
  /** Map of gate number (string key) to projected gate date (ISO date string). */
  projectedGateDates: z.record(z.string(), z.string()).exactOptional(),
  /** Whether the portfolio hit rate target was met for this project. */
  hitRateMet: z.boolean().exactOptional(),
  /** Whether the post-launch review has been completed. */
  postLaunchReviewComplete: z.boolean().exactOptional(),
  canvas: ProjectCanvasSchema.exactOptional(),
  charter: ProjectCharterSchema.exactOptional(),
  /** Customers qualifying this product, each with its lab-trial log. */
  customerQualifications: z.array(CustomerQualificationSchema).exactOptional(),
  /** The project's risk register. */
  risks: z.array(ProjectRiskSchema).exactOptional(),
  /** What must be true for the project to work, each tested by a gate. */
  assumptions: z.array(ProjectAssumptionSchema).exactOptional(),
  /**
   * Manufacturing Readiness Level (1-10), the manufacturing counterpart of TRL.
   * @see U.S. Department of Defense, Manufacturing Readiness Level (MRL) Deskbook.
   */
  mrl: z.number().int().min(1).max(10).exactOptional(),
  scaleUpStage: ScaleUpStageSchema.exactOptional(),
  endMarkets: z.array(EndMarketSchema).exactOptional(),
  sustainability: z.array(SustainabilityAttributeSchema).exactOptional(),
  /** The life-cycle assessment's status. */
  lcaStatus: LcaStatusSchema.exactOptional(),
  /** IDs of the portfolio objectives (OKRs) this project serves. */
  okrIds: z.array(z.string()).exactOptional(),
  /** IDs of the key results this project serves; plain ids, so this module imports nothing from strategy. */
  keyResultIds: z.array(z.string()).exactOptional(),
}).superRefine((project, ctx) => {
  if (!trackFitsVariant(project)) {
    ctx.addIssue({ code: 'custom', path: ['processVariant'], message: 'AI-adoption projects, and only they, run on the RAPID process' });
  }
});

export type PrismProject = z.output<typeof PrismProjectSchema>;

/**
 * A project as the data boundary reads it (localStorage load, JSON import). Some older
 * records kept their kill date only in `archivedAt`: a killed project with no `killedAt` takes
 * it from there, and `archivedAt` is dropped.
 */
export const StoredPrismProjectSchema = PrismProjectSchema.extend({ archivedAt: z.string().exactOptional() }).transform(
  ({ archivedAt, ...project }): PrismProject =>
    project.status === 'killed' && project.killedAt === undefined && archivedAt !== undefined
      ? { ...project, killedAt: archivedAt }
      : project,
);
