'use client';

import type { IdeaModel } from '@/types/idea-model';
import type { Portfolio } from '@/types/prism-portfolio';
import type { PrismProject } from '@/types/prism-project';
import { getDAL, isDbModeEnabled } from '@/store/dal-provider';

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

export async function replaceSharedDataInCurrentMode(input: {
  projects: PrismProject[];
  ideas: IdeaModel[];
  portfolio: Portfolio;
}): Promise<void> {
  if (!isDbModeEnabled()) {
    throw new Error('replaceSharedDataInCurrentMode() is only for DB mode.');
  }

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
