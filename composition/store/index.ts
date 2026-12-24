import { create } from 'zustand';
import { createPrismPortfolioSlice, type PrismPortfolioSlice } from '@/modules/portfolio/state/prism-portfolio-slice';
import { createPrismEvaluationSlice, type PrismEvaluationSlice } from '@/modules/prism/state/prism-evaluation-slice';
import { createPrismFinancialSlice, type PrismFinancialSlice } from '@/modules/financials/state/prism-financial-slice';
import { createPrismProjectSlice, type PrismProjectSlice } from '@/modules/projects/state/prism-project-slice';
import { createIdeaSlice, type IdeaSlice } from '@/modules/ideas/state';
import { createSettingsSlice, type SettingsSlice } from './settings-slice';
import { createGateReviewSlice, type GateReviewSlice } from '@/modules/gates/state/gate-review-slice';
import { createScenarioSlice, type ScenarioSlice } from '@/modules/scenarios/state/scenario-slice';
import { createPostLaunchReviewSlice, type PostLaunchReviewSlice } from '@/modules/gates/state/post-launch-review-slice';
import { createObjectiveSlice, createScorecardSlice, type ObjectiveSlice, type ScorecardSlice } from '@/modules/strategy/state';
import type { SharedData } from '@/composition/data/shared-data';
import type { UserRole } from '@/platform/auth/permissions';

export type AppStore = PrismPortfolioSlice &
  PrismEvaluationSlice &
  PrismFinancialSlice &
  PrismProjectSlice &
  IdeaSlice &
  SettingsSlice &
  GateReviewSlice &
  ScenarioSlice &
  PostLaunchReviewSlice &
  ObjectiveSlice &
  ScorecardSlice & {
    /** The first load has finished; `loadFailures` says whether it all came through. */
    isHydrated: boolean;
    /** The kinds of data whose last read failed (`loadShared`). What the store holds of them is empty or old, not fact. */
    loadFailures: readonly SharedData[];
    /** The signed-in member's role in DB mode, loaded with the data; null in localStorage mode. */
    viewerRole: UserRole | null;
    /** The signed-in member, whose scores are their own, in DB mode; null in localStorage mode. */
    viewer: { id: string; name: string } | null;
    /**
     * Deletes a project and everything that points at it. The DAL's delete already removes the
     * stored gate reviews, post-launch reviews, scorecards and scenario links (DB mode cascades them); this
     * drops them from the store too. Ideas promoted to the project stay promoted, without the link.
     * A refused delete puts it all back.
     */
    deleteProject: (id: string) => Promise<void>;
  };

export const useStore = create<AppStore>()((...args) => ({
  ...createPrismPortfolioSlice(...args),
  ...createPrismEvaluationSlice(...args),
  ...createPrismFinancialSlice(...args),
  ...createPrismProjectSlice(...args),
  ...createIdeaSlice(...args),
  ...createSettingsSlice(...args),
  ...createGateReviewSlice(...args),
  ...createScenarioSlice(...args),
  ...createPostLaunchReviewSlice(...args),
  ...createObjectiveSlice(...args),
  ...createScorecardSlice(...args),
  viewer: null,
  isHydrated: false,
  loadFailures: [],
  viewerRole: null,
  deleteProject: async (id) => {
    const [set, get] = args;
    const before = get();
    const ofProject = (record: { projectId: string }) => record.projectId === id;
    const others = (record: { projectId: string }) => record.projectId !== id;
    const deletion = before.deletePrismProject(id);
    set((state) => ({
      gateReviews: state.gateReviews.filter(others),
      postLaunchReviews: state.postLaunchReviews.filter(others),
      scorecards: state.scorecards.filter(others),
      scenarios: state.scenarios.map((s) =>
        s.includedProjectIds.includes(id)
          ? { ...s, includedProjectIds: s.includedProjectIds.filter((projectId) => projectId !== id) }
          : s,
      ),
    }));
    if (!(await deletion)) {
      const linked = new Map(before.scenarios.map((s) => [s.id, s.includedProjectIds]));
      set((state) => ({
        gateReviews: [...state.gateReviews, ...before.gateReviews.filter(ofProject)],
        postLaunchReviews: [...state.postLaunchReviews, ...before.postLaunchReviews.filter(ofProject)],
        scorecards: [...state.scorecards, ...before.scorecards.filter(ofProject)],
        scenarios: state.scenarios.map((s) => ({ ...s, includedProjectIds: linked.get(s.id) ?? s.includedProjectIds })),
      }));
      return;
    }
    for (const idea of before.prismIdeas) {
      if (idea.promotedToProjectId === id) void get().updatePrismIdea(idea.id, { promotedToProjectId: undefined });
    }
  },
}));
