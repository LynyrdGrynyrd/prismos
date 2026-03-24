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

export type AppStore = ProjectSlice &
  PortfolioSlice &
  PrismSlice &
  IdeasSlice &
  FundingPipelineSlice &
  ImpactSlice &
  GateDecisionSlice &
  GovernanceSlice &
  PartnerSlice &
  FilterSlice & {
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
  isHydrated: false,
}));
