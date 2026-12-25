import * as z from '@/shared/lib/zod';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema, makeEmptyPortfolio, withLegacyAnalytics, type Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ImportedData } from './import-export';
import type { DemoSet } from '@/composition/demo/demo-sets';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import { ObjectiveSchema } from '@/modules/strategy/model/objectives';
import { ScorecardRecordSchema } from '@/modules/strategy/model/scorecards';

/** Everything replaceAll() writes, each record on its own; `ReplaceAllSnapshotSchema` also checks how they fit together. */
export const SnapshotRecordsSchema = z.object({
  projects: z.array(PrismProjectSchema),
  ideas: z.array(IdeaModelSchema),
  portfolio: PortfolioSchema,
  gateReviews: z.array(GateReviewRecordSchema),
  postLaunchReviews: z.array(PostLaunchReviewSchema),
  scenarios: z.array(ScenarioSchema),
  /** A replace that passes none clears them (Start Fresh, Clear All). */
  objectives: z.array(ObjectiveSchema).default([]),
  /** Scorecards belong to projects: a replace that passes none, as CSV import does, clears them. */
  scorecards: z.array(ScorecardRecordSchema).default([]),
});

type SnapshotLists = Omit<z.output<typeof SnapshotRecordsSchema>, 'portfolio'>;

/**
 * What the database's keys refuse, so both adapters take the same files: no id or one twice, a record of a
 * project that is not there, a second scorecard for one project, kind and gate. Each message
 * follows the record's name.
 */
export function misfits(lists: SnapshotLists): { path: [keyof SnapshotLists, number]; message: string }[] {
  const found: ReturnType<typeof misfits> = [];
  for (const kind of ['projects', 'ideas', 'gateReviews', 'postLaunchReviews', 'scenarios', 'objectives', 'scorecards'] as const) {
    const ids = new Set<string>();
    lists[kind].forEach(({ id }, index) => {
      if (id.trim() === '') found.push({ path: [kind, index], message: 'has no id' });
      else if (ids.has(id)) found.push({ path: [kind, index], message: `has the id of another one, ${id}` });
      ids.add(id);
    });
  }
  const projectIds = new Set(lists.projects.map((project) => project.id));
  for (const kind of ['gateReviews', 'postLaunchReviews', 'scorecards'] as const) {
    lists[kind].forEach(({ projectId }, index) => {
      if (!projectIds.has(projectId)) found.push({ path: [kind, index], message: 'belongs to a project that is not there' });
    });
  }
  const gates = new Set<string>();
  lists.scorecards.forEach(({ projectId, kind, gateNumber }, index) => {
    const gate = `${projectId} ${kind} ${gateNumber}`;
    if (gates.has(gate)) found.push({ path: ['scorecards', index], message: 'is a second one for its project, kind and gate' });
    gates.add(gate);
  });
  return found;
}

/**
 * The same data without what a deleted project left behind, which shows nowhere and the database
 * refuses: its reviews and scorecards (`dropped` counts them), and its links in scenarios. Older
 * versions deleted a project and left them.
 */
export function withoutOrphans<T extends Pick<SnapshotLists, 'projects' | 'gateReviews' | 'postLaunchReviews' | 'scorecards' | 'scenarios'>>(
  data: T,
): { data: T; dropped: number } {
  const projectIds = new Set(data.projects.map((project) => project.id));
  const ofProject = (record: { projectId: string }) => projectIds.has(record.projectId);
  const [gateReviews, postLaunchReviews, scorecards] = [data.gateReviews.filter(ofProject), data.postLaunchReviews.filter(ofProject), data.scorecards.filter(ofProject)];
  const count = (lists: { length: number }[]) => lists.reduce((sum, list) => sum + list.length, 0);
  return {
    data: {
      ...data,
      gateReviews,
      postLaunchReviews,
      scorecards,
      scenarios: data.scenarios.map((scenario) => ({ ...scenario, includedProjectIds: scenario.includedProjectIds.filter((id) => projectIds.has(id)) })),
    },
    dropped: count([data.gateReviews, data.postLaunchReviews, data.scorecards]) - count([gateReviews, postLaunchReviews, scorecards]),
  };
}

/**
 * Everything replaceAll() writes: every shared entity. A new entity joins it ("Adding stored data" in docs/reference/architecture-map.md).
 * Server-safe, so the replace-all route can parse request bodies with it.
 */
export const ReplaceAllSnapshotSchema = SnapshotRecordsSchema.superRefine((snapshot, ctx) => {
  for (const { path, message } of misfits(snapshot)) ctx.addIssue({ code: 'custom', path, message });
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
  return {
    projects: data.projects,
    ideas: data.ideas,
    // An older file kept revenue and the gridlock threshold beside the portfolio; they are settings now.
    portfolio: withLegacyAnalytics(portfolio, data.analytics),
    gateReviews: data.gateReviews,
    postLaunchReviews: data.postLaunchReviews,
    scenarios: data.scenarios,
    objectives: data.objectives,
    scorecards: data.scorecards,
  };
}
