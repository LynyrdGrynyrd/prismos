import { create } from 'zustand';
import { createPrismPortfolioSlice, type PrismPortfolioSlice } from './prism-portfolio-slice';
import { createPrismEvaluationSlice, type PrismEvaluationSlice } from './prism-evaluation-slice';
import { createPrismFinancialSlice, type PrismFinancialSlice } from './prism-financial-slice';
import { createPrismProjectSlice, type PrismProjectSlice } from './prism-project-slice';
import { createSettingsSlice, type SettingsSlice } from './settings-slice';
import { createGateReviewSlice, type GateReviewSlice } from './gate-review-slice';
import { createScenarioSlice, type ScenarioSlice } from './scenario-slice';
import { createPostLaunchReviewSlice, type PostLaunchReviewSlice } from './post-launch-review-slice';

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
