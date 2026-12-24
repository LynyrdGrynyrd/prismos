import { create } from 'zustand';
import { createPrismPortfolioSlice, type PrismPortfolioSlice } from '@/modules/portfolio/state/prism-portfolio-slice';
import { createPrismEvaluationSlice, type PrismEvaluationSlice } from '@/modules/prism/state/prism-evaluation-slice';
import { createPrismFinancialSlice, type PrismFinancialSlice } from '@/modules/financials/state/prism-financial-slice';
import { createPrismProjectSlice, type PrismProjectSlice } from '@/modules/projects/state/prism-project-slice';
import { createSettingsSlice, type SettingsSlice } from './settings-slice';
import { createGateReviewSlice, type GateReviewSlice } from '@/modules/gates/state/gate-review-slice';
import { createScenarioSlice, type ScenarioSlice } from '@/modules/scenarios/state/scenario-slice';
import { createPostLaunchReviewSlice, type PostLaunchReviewSlice } from '@/modules/gates/state/post-launch-review-slice';
import { createObjectiveSlice, createScorecardSlice, type ObjectiveSlice, type ScorecardSlice } from '@/modules/strategy/state';
import type { UserRole } from '@/platform/auth/permissions';

export type AppStore = PrismPortfolioSlice &
  PrismEvaluationSlice &
  PrismFinancialSlice &
  PrismProjectSlice &
  SettingsSlice &
  GateReviewSlice &
  ScenarioSlice &
  PostLaunchReviewSlice &
  ObjectiveSlice &
  ScorecardSlice & {
    isHydrated: boolean;
    /** The signed-in member's role in DB mode, loaded with the data; null in localStorage mode (D-02). */
    viewerRole: UserRole | null;
    /** The signed-in member, whose scores are their own, in DB mode; null in localStorage mode. */
    viewer: { id: string; name: string } | null;
    /**
     * Deletes a project and everything that points at it. The DAL's delete already removes the
     * stored gate reviews, post-launch reviews, scorecards and scenario links (DB mode cascades them); this
     * drops them from the store too. Ideas promoted to the project stay promoted, without the link.
     */
    deleteProject: (id: string) => void;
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
  ...createObjectiveSlice(...args),
  ...createScorecardSlice(...args),
  isHydrated: false,
  viewerRole: null,
  viewer: null,
  deleteProject: (id) => {
    const [set, get] = args;
    const { deletePrismProject, updatePrismIdea, prismIdeas } = get();
    deletePrismProject(id);
    set((state) => ({
      gateReviews: state.gateReviews.filter((r) => r.projectId !== id),
      postLaunchReviews: state.postLaunchReviews.filter((r) => r.projectId !== id),
      scorecards: state.scorecards.filter((s) => s.projectId !== id),
      scenarios: state.scenarios.map((s) =>
        s.includedProjectIds.includes(id)
          ? { ...s, includedProjectIds: s.includedProjectIds.filter((projectId) => projectId !== id) }
          : s,
      ),
    }));
    for (const idea of prismIdeas) {
      if (idea.promotedToProjectId === id) updatePrismIdea(idea.id, { promotedToProjectId: undefined });
    }
  },
}));
