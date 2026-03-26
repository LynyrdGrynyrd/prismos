import { create } from 'zustand';
import { createFilterSlice, type FilterSlice } from './filter-slice';
import { createFundingPipelineSlice, type FundingPipelineSlice } from './funding-pipeline-slice';
import { createGateDecisionSlice, type GateDecisionSlice } from './gate-decision-slice';
import { createGovernanceSlice, type GovernanceSlice } from './governance-slice';
import { createIdeasSlice, type IdeasSlice } from './ideas-slice';
import { createImpactSlice, type ImpactSlice } from './impact-slice';
import { createPartnerSlice, type PartnerSlice } from './partner-slice';
import { createPortfolioSlice, type PortfolioSlice } from './portfolio-slice';
import { createPrismSlice, type PrismSlice } from './prism-slice';
import { createProjectSlice, type ProjectSlice } from './project-slice';
// PrismOS new slices
import { createPrismPortfolioSlice, type PrismPortfolioSlice } from './prism-portfolio-slice';
import { createPrismEvaluationSlice, type PrismEvaluationSlice } from './prism-evaluation-slice';
import { createPrismFinancialSlice, type PrismFinancialSlice } from './prism-financial-slice';
import { createPrismProjectSlice, type PrismProjectSlice } from './prism-project-slice';
import { createSettingsSlice, type SettingsSlice } from './settings-slice';
import { createGateReviewSlice, type GateReviewSlice } from './gate-review-slice';
import { createScenarioSlice, type ScenarioSlice } from './scenario-slice';
import { createPostLaunchReviewSlice, type PostLaunchReviewSlice } from './post-launch-review-slice';

export type AppStore = ProjectSlice &
  PortfolioSlice &
  PrismSlice &
  IdeasSlice &
  FundingPipelineSlice &
  ImpactSlice &
  GateDecisionSlice &
  GovernanceSlice &
  PartnerSlice &
  FilterSlice &
  // PrismOS new slices
  PrismPortfolioSlice &
  PrismEvaluationSlice &
  PrismFinancialSlice &
  PrismProjectSlice &
  SettingsSlice &
  GateReviewSlice &
  ScenarioSlice &
  PostLaunchReviewSlice & {
    isHydrated: boolean;
  };

export const useStore = create<AppStore>()((...args) => ({
  ...createProjectSlice(...args),
  ...createPortfolioSlice(...args),
  ...createPrismSlice(...args),
  ...createIdeasSlice(...args),
  ...createFundingPipelineSlice(...args),
  ...createImpactSlice(...args),
  ...createGateDecisionSlice(...args),
  ...createGovernanceSlice(...args),
  ...createPartnerSlice(...args),
  ...createFilterSlice(...args),
  // PrismOS new slices
  ...createPrismPortfolioSlice(...args),
  ...createPrismEvaluationSlice(...args),
  ...createPrismFinancialSlice(...args),
  ...createPrismProjectSlice(...args),
  ...createSettingsSlice(...args),
  ...createGateReviewSlice(...args),
  ...createScenarioSlice(...args),
  ...createPostLaunchReviewSlice(...args),
  isHydrated: false,
}));
