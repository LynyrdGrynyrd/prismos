import { create } from 'zustand';
import { createPrismPortfolioSlice, type PrismPortfolioSlice } from '@/modules/portfolio/state/prism-portfolio-slice';
import { createPrismEvaluationSlice, type PrismEvaluationSlice } from '@/modules/prism/state/prism-evaluation-slice';
import { createPrismFinancialSlice, type PrismFinancialSlice } from '@/modules/financials/state/prism-financial-slice';
import { createPrismProjectSlice, type PrismProjectSlice } from '@/modules/projects/state/prism-project-slice';
import { createSettingsSlice, type SettingsSlice } from './settings-slice';
import { createGateReviewSlice, type GateReviewSlice } from '@/modules/gates/state/gate-review-slice';
import { createScenarioSlice, type ScenarioSlice } from '@/modules/scenarios/state/scenario-slice';
import { createPostLaunchReviewSlice, type PostLaunchReviewSlice } from '@/modules/gates/state/post-launch-review-slice';

export type AppStore = PrismPortfolioSlice &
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
