// ---------------------------------------------------------------------------
// Legacy PIC types — explicit named exports (no wildcards to prevent shadowing)
// These are used by inherited PIC components. New PrismOS code should use the
// types below (PrismProject, IdeaModel, etc.) instead.
// ---------------------------------------------------------------------------

// project.ts
export type {
  GateStatus,
  ProjectType,
  PriorityLevel,
  ProjectStatus,
  ClosureReason,
  HelpNeededCategory,
  Task,
  Milestone,
  Deliverable,
  Document,
  Risk,
  TeamMember,
  Stakeholder,
  RevenueProjection,
  AuditLogEntry,
  TRLEntry,
  PreCompetitiveBoundary,
  Comment,
  ClosureReport,
  Project,
} from './project';
export {
  GateStatusEnum,
  ProjectTypeEnum,
  PriorityLevelEnum,
  ProjectStatusEnum,
  ClosureReasonEnum,
  HelpNeededCategoryEnum,
  TaskSchema,
  MilestoneSchema,
  DeliverableSchema,
  DocumentSchema,
  RiskSchema,
  TeamMemberSchema,
  StakeholderSchema,
  RevenueProjectionSchema,
  AuditLogEntrySchema,
  TRLEntrySchema,
  PreCompetitiveBoundarySchema,
  CommentSchema,
  ClosureReportSchema,
  ProjectSchema,
} from './project';

// prism.ts (legacy PRISM evaluation model used by PIC components)
export type {
  SubFactor,
  Criterion,
  Rater,
  CashFlow,
  Financials,
  Calculations,
  Scenario,
  PrismEvaluation,
} from './prism';
export {
  PRISM_CRITERIA,
  SUB_WEIGHTS,
  DEBATE_ZONE_THRESHOLD,
  PS_REGRESSION_SLOPE,
  PS_REGRESSION_INTERCEPT,
  RaterSchema,
  CashFlowSchema,
  FinancialsSchema,
  CalculationsSchema,
  ScenarioSchema,
  PrismEvaluationSchema,
  emptyScores,
} from './prism';

// stage-template.ts
export type {
  StageDefinition,
  StageTemplate,
} from './stage-template';
export {
  StageDefinitionSchema,
  StageTemplateSchema,
  BUILT_IN_TEMPLATES,
} from './stage-template';

// idea.ts (legacy Idea type — new code should use IdeaModel below)
export type { Idea } from './idea';
export { IdeaSchema } from './idea';

// portfolio.ts
export type {
  Contact,
  RelationshipStatus,
  PartnerHealth,
  Partner,
  FundingSource,
  GovernanceStructure,
  PerformanceTargets,
  QuarterlySnapshot,
  TimelineMilestone,
  InfrastructureItem,
  InvestingPartner,
  RiskRegisterEntry,
  FundingAllocation,
  PortfolioConfig,
} from './portfolio';
export {
  PartnerHealthSchema,
  ContactSchema,
  RelationshipStatusSchema,
  PartnerSchema,
  FundingSourceSchema,
  GovernanceLeaderSchema,
  GovernanceStructureSchema,
  PerformanceTargetsSchema,
  QuarterlySnapshotSchema,
  TimelineMilestoneSchema,
  InfrastructureItemSchema,
  InvestingPartnerSchema,
  RiskRegisterEntrySchema,
  FundingAllocationSchema,
  PortfolioConfigSchema,
} from './portfolio';

// funding-opportunity.ts
export type {
  FundingOpportunityStage,
  ProgramOfficer,
  FundingOpportunity,
} from './funding-opportunity';
export {
  FundingOpportunityStageEnum,
  ProgramOfficerSchema,
  FundingOpportunitySchema,
} from './funding-opportunity';

// impact.ts
export type {
  ImpactCategory,
  ImpactEntry,
} from './impact';
export {
  ImpactCategoryEnum,
  ImpactEntrySchema,
} from './impact';

// gate-decision.ts (legacy gate decisions — new code should use GateDecisionModel/PrismGateOutcome below)
export type {
  GateDecision,
} from './gate-decision';
export {
  GateDecisionOutcomeEnum,
  GateDecisionSchema,
} from './gate-decision';
// NOTE: GateDecisionOutcome from gate-decision.ts ('advance'|'hold'|'pivot'|'kill') is intentionally
// NOT re-exported here. New code should use PrismGateOutcome ('go'|'kill'|'hold'|'recycle') from gate.ts.
// Legacy components that need GateDecisionOutcome should import directly from '@/types/gate-decision'.

// governance-event.ts
export type {
  GovernanceEventType,
  GovernanceEvent,
} from './governance-event';
export {
  GovernanceEventTypeEnum,
  GovernanceEventSchema,
} from './governance-event';

// report-template.ts
export type {
  ReportAudience,
  ReportSectionType,
  ReportSection,
  GeneratedReport,
} from './report-template';
export {
  ReportAudienceEnum,
  ReportSectionTypeEnum,
  ReportSectionSchema,
  GeneratedReportSchema,
} from './report-template';

// ---------------------------------------------------------------------------
// PrismOS types (new — Cooper framework data model)
// ---------------------------------------------------------------------------

// Portfolio & settings
export {
  StrategicBucketSchema,
  PortfolioSettingsSchema,
  PortfolioSchema,
  PsModelTypeSchema,
  PsModelConfigSchema,
} from './prism-portfolio';
export type {
  StrategicBucket,
  PortfolioSettings,
  Portfolio,
  PsModelType,
  PsModelConfig,
  PortfolioInput,
} from './prism-portfolio';

// PRISM criteria definitions (supersedes legacy PRISM_CRITERIA in prism.ts —
// the new one has weights and scoring guidance; the legacy one does not)
export {
  SubFactorDefinitionSchema,
  CriterionDefinitionSchema,
  assertCriterionWeightSum,
  assertSubFactorWeightSums,
  PRISM_CRITERIA as PRISM_CRITERIA_V2,  // alias to avoid conflict with legacy export
} from './prism-criteria';
export type {
  SubFactorDefinition,
  CriterionDefinition,
} from './prism-criteria';

// PRISM evaluation
export {
  PrismRaterSchema,
  SubFactorScoreSchema,
  CriterionScoreSchema,
  PrismRaterScoresSchema,
  PrismCalculationsSchema,
  PrismEvaluationModelSchema,
} from './prism-evaluation';
export type {
  PrismRater,
  SubFactorScore,
  CriterionScore as PrismCriterionScore,  // alias to avoid conflict with legacy
  PrismRaterScores,
  PrismCalculations,
  PrismEvaluationModel,
  PrismEvaluationModelInput,
} from './prism-evaluation';

// ECV types
export {
  EcvFormulaVariantSchema,
  EcvSnapshotSchema,
  AgileEcvInputsSchema,
} from './ecv';
export type {
  EcvFormulaVariant,
  EcvSnapshot,
  AgileEcvInputs,
  EcvSnapshotInput,
  AgileEcvInputsInput,
} from './ecv';

// Gate decisions (PrismOS model — supersedes legacy gate-decision.ts)
export {
  GateDecisionOutcomeSchema as PrismGateOutcomeSchema,
  MustMeetCriterionSchema,
  ShouldMeetCriterionSchema,
  GateDecisionModelSchema,
} from './gate';
export type {
  GateDecisionOutcome as PrismGateOutcome,
  MustMeetCriterion,
  ShouldMeetCriterion,
  GateDecisionModel,
  GateDecisionModelInput,
} from './gate';

// Project (PrismOS model — supersedes legacy Project in project.ts)
export {
  StageGateStageSchema,
  PrismProjectStatusSchema,
  InnovationTypeSchema,
  ProcessVariantSchema,
  TrackTypeSchema,
  PrismTeamMemberSchema,
  PrismStakeholderSchema,
  ProjectFinancialsSchema,
  PrismProjectSchema,
} from './prism-project';
export type {
  StageGateStage,
  PrismProjectStatus,
  InnovationType,
  ProcessVariant,
  TrackType,
  PrismTeamMember,
  PrismStakeholder,
  ProjectFinancials,
  PrismProject,
  PrismProjectInput,
} from './prism-project';

// Idea (PrismOS model)
export {
  IdeaStatusSchema,
  IdeaModelSchema,
} from './idea-model';
export type {
  IdeaStatus,
  IdeaModel,
  IdeaModelInput,
} from './idea-model';
