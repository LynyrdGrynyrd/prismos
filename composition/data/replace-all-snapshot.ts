import { z } from '@/shared/lib/zod';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema, makeEmptyPortfolio, type Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ImportedData } from './import-export';
import type { DemoSet } from '@/composition/demo/demo-sets';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { ObjectiveSchema } from '@/modules/strategy/model/objectives';
import { ScorecardRecordSchema } from '@/modules/strategy/model/scorecards';

/**
 * Everything replaceAll() writes: every shared entity. An entity added under the X-03 recipe joins it.
 * Server-safe, so the replace-all route can parse request bodies with it.
 */
export const ReplaceAllSnapshotSchema = z
  .object({
    projects: z.array(PrismProjectSchema),
    ideas: z.array(IdeaModelSchema),
    portfolio: PortfolioSchema,
    gateReviews: z.array(GateReviewRecordSchema),
    postLaunchReviews: z.array(PostLaunchReviewSchema),
    scenarios: z.array(ScenarioSchema),
    /** A replace that passes none clears them (Start Fresh, Clear All). */
    objectives: z.array(ObjectiveSchema).default([]),
    /** Scorecards belong to projects (S-09): a replace that passes none, as CSV import does, clears them. */
    scorecards: z.array(ScorecardRecordSchema).default([]),
  })
  // What the database's keys refuse, refused here too, so both adapters take the same files.
  .superRefine((snapshot, ctx) => {
    const projectIds = new Set(snapshot.projects.map((project) => project.id));
    const ids = new Set<string>();
    const gates = new Set<string>();
    snapshot.scorecards.forEach((scorecard, index) => {
      const gate = `${scorecard.projectId} ${scorecard.kind} ${scorecard.gateNumber}`;
      let message: string | null = null;
      if (ids.has(scorecard.id)) message = 'Each scorecard id once';
      else if (gates.has(gate)) message = 'One scorecard per project, kind and gate';
      else if (!projectIds.has(scorecard.projectId)) message = 'A scorecard for a project the snapshot does not hold';
      if (message) ctx.addIssue({ code: 'custom', path: ['scorecards', index], message });
      ids.add(scorecard.id);
      gates.add(gate);
    });
  });

export type ReplaceAllSnapshot = z.output<typeof ReplaceAllSnapshotSchema>;
/** What a caller hands replaceAll(): the snapshot before defaults fill it. */
export type ReplaceAllSnapshotInput = z.input<typeof ReplaceAllSnapshotSchema>;

// What each replace writes, built in one place for every button that offers it.

/** A demo set, all of it: Load Demo, Load Sample Data and the first-visit seed. */
export function demoSnapshot(demo: DemoSet): ReplaceAllSnapshotInput {
  return {
    projects: demo.projects,
    ideas: demo.ideas,
    portfolio: demo.portfolio,
    gateReviews: demo.gateReviews,
    postLaunchReviews: [],
    scenarios: [],
    objectives: demo.objectives,
    scorecards: demo.scorecards,
  };
}

/** No portfolio content: Start Fresh and Clear All. OKRs are content, so they go; buckets and gate templates are configuration and stay. */
export function emptySnapshot(portfolioSettings: Portfolio['settings']): ReplaceAllSnapshotInput {
  const { okrs: _okrs, ...settings } = portfolioSettings;
  return {
    projects: [],
    ideas: [],
    portfolio: makeEmptyPortfolio(settings),
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
    objectives: [],
  };
}

/**
 * A CSV file's projects, under the id the new projects and the kept objectives carry. The file
 * carries only projects; the objectives stay, without links to the new projects. The scorecards
 * belong to the projects it replaces, so they go (the snapshot's default).
 */
export function csvSnapshot(
  projects: PrismProject[],
  portfolioId: string,
  portfolioSettings: Portfolio['settings'],
  objectives: Objective[],
): ReplaceAllSnapshotInput {
  return {
    projects,
    ideas: [],
    portfolio: { ...makeEmptyPortfolio(portfolioSettings), id: portfolioId },
    gateReviews: [],
    postLaunchReviews: [],
    scenarios: [],
    objectives,
  };
}

/** A JSON export, all of it, with an empty portfolio when the file has none. */
export function jsonSnapshot(data: ImportedData, portfolioSettings: Portfolio['settings']): ReplaceAllSnapshotInput {
  const portfolio = data.portfolio ?? makeEmptyPortfolio(portfolioSettings);
  const { settings } = portfolio;
  // An older file kept revenue and the gridlock threshold beside the portfolio; they are settings now (D-20).
  const holdsAnalytics = settings.portfolioRevenue !== undefined || settings.gridlockThreshold !== undefined;
  return {
    projects: data.projects,
    ideas: data.ideas,
    portfolio: data.analytics && !holdsAnalytics ? { ...portfolio, settings: { ...settings, ...data.analytics } } : portfolio,
    gateReviews: data.gateReviews,
    postLaunchReviews: data.postLaunchReviews,
    scenarios: data.scenarios,
    objectives: data.objectives,
    scorecards: data.scorecards,
  };
}
