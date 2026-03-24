// ---------------------------------------------------------------------------
// Legacy PIC types (preserved for backward compatibility with existing components)
// ---------------------------------------------------------------------------
export * from './project';
export * from './prism';
export * from './stage-template';
export * from './idea';
export * from './portfolio';
export * from './funding-opportunity';
export * from './impact';
export * from './gate-decision';
export * from './governance-event';
export * from './report-template';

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
