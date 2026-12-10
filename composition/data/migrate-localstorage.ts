import type { DataAccessLayer } from './dal';
import { upgradeLegacyGateDecisions } from './dal-client';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';

function makeMigratedPortfolio(settings: PortfolioSettings): Portfolio {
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
 * One-time migration: reads PrismOS data from localStorage and writes to DB via DAL.
 * Called on first DB-mode boot when DB is empty but localStorage has data.
 * Returns count of migrated records.
 */
export async function migrateLocalStorageToDb(dal: DataAccessLayer): Promise<number> {
  let count = 0;
  // Legacy project gate decisions become gate reviews first, so they migrate with the reviews.
  upgradeLegacyGateDecisions();

  // Projects
  const projectsRaw = localStorage.getItem('prismos-prism-projects');
  if (projectsRaw) {
    try {
      const projects: unknown = JSON.parse(projectsRaw);
      if (Array.isArray(projects)) {
        await dal.projects.bulkCreate(projects);
        count += projects.length;
      }
    } catch { /* skip corrupt data */ }
  }

  // Ideas
  const ideasRaw = localStorage.getItem('prismos-prism-ideas');
  if (ideasRaw) {
    try {
      const ideas: unknown = JSON.parse(ideasRaw);
      if (Array.isArray(ideas)) {
        for (const idea of ideas) {
          await dal.ideas.create(idea);
          count++;
        }
      }
    } catch { /* skip */ }
  }

  // Portfolio
  const portfolioContainerRaw = localStorage.getItem('prismos-prism-portfolio');
  if (portfolioContainerRaw) {
    try {
      const portfolio: unknown = JSON.parse(portfolioContainerRaw);
      await dal.portfolio.upsert(portfolio as Parameters<typeof dal.portfolio.upsert>[0]);
      count++;
    } catch { /* skip corrupt data */ }
  }

  // Legacy portfolio settings fallback
  const portfolioRaw = localStorage.getItem('prismos-portfolio-settings');
  if (portfolioRaw && !portfolioContainerRaw) {
    try {
      const settings = JSON.parse(portfolioRaw) as PortfolioSettings;
      await dal.portfolio.upsert(makeMigratedPortfolio(settings));
      count++;
    } catch { /* skip */ }
  }

  // Gate reviews
  const gateReviewsRaw = localStorage.getItem('prismos-gate-reviews');
  if (gateReviewsRaw) {
    try {
      const reviews: unknown = JSON.parse(gateReviewsRaw);
      if (Array.isArray(reviews)) {
        for (const r of reviews) {
          await dal.gateReviews.create(r);
          count++;
        }
      }
    } catch { /* skip */ }
  }

  // Scenarios
  const scenariosRaw = localStorage.getItem('prismos-scenarios');
  if (scenariosRaw) {
    try {
      const scenarios: unknown = JSON.parse(scenariosRaw);
      if (Array.isArray(scenarios)) {
        for (const s of scenarios) {
          await dal.scenarios.create(s);
          count++;
        }
      }
    } catch { /* skip */ }
  }

  // Post-launch reviews
  const plrRaw = localStorage.getItem('prismos-post-launch-reviews');
  if (plrRaw) {
    try {
      const reviews: unknown = JSON.parse(plrRaw);
      if (Array.isArray(reviews)) {
        for (const r of reviews) {
          await dal.postLaunchReviews.create(r);
          count++;
        }
      }
    } catch { /* skip */ }
  }

  // Does NOT migrate prismos-ui-settings — those stay in localStorage (device-local)

  // Mark migration complete
  await dal.settings.set('prismos-migration-done', true);

  return count;
}
