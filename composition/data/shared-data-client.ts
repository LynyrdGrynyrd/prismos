'use client';

import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { getDAL } from '@/composition/store/dal-provider';

export function makeEmptyPortfolio(settings: Portfolio['settings']): Portfolio {
  const now = new Date().toISOString();

  return {
    id: 'portfolio-default',
    name: 'PrismOS Portfolio',
    description: '',
    createdAt: now,
    updatedAt: now,
    strategicBuckets: settings.strategicBuckets,
    settings,
  };
}

/**
 * Replace every shared record (projects, ideas, the portfolio, and the gate
 * reviews, scenarios and post-launch reviews that refer to them) through the
 * active DAL. Used by import, "Load demo", "Start Fresh" and "Clear all".
 */
export async function replaceSharedData(input: {
  projects: PrismProject[];
  ideas: IdeaModel[];
  portfolio: Portfolio;
}): Promise<void> {
  const dal = getDAL();

  const [existingProjects, existingIdeas, existingGateReviews, existingScenarios, existingPostLaunchReviews] =
    await Promise.all([
      dal.projects.list(),
      dal.ideas.list(),
      dal.gateReviews.list(),
      dal.scenarios.list(),
      dal.postLaunchReviews.list(),
    ]);

  await Promise.all(existingPostLaunchReviews.map((review) => dal.postLaunchReviews.delete(review.id)));
  await Promise.all(existingGateReviews.map((review) => dal.gateReviews.delete(review.id)));
  await Promise.all(existingScenarios.map((scenario) => dal.scenarios.delete(scenario.id)));
  await Promise.all(existingIdeas.map((idea) => dal.ideas.delete(idea.id)));
  await Promise.all(existingProjects.map((project) => dal.projects.delete(project.id)));

  await dal.portfolio.upsert(input.portfolio);

  if (input.projects.length > 0) {
    await dal.projects.bulkCreate(input.projects);
  }

  await Promise.all(input.ideas.map((idea) => dal.ideas.create(idea)));
}
