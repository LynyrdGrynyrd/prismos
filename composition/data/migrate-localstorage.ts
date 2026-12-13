import type { DataAccessLayer } from './dal';
import { localStorageDAL, objectivesDAL, portfolioDAL, portfolioSettingsDAL, postLaunchReviewsDAL, scorecardsDAL, upgradeLegacyGateDecisions } from './dal-client';
import { moveLegacyOkrs } from './move-legacy-okrs';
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

/** What a first DB-mode boot copied, and how many records the database refused. */
export interface MigrationResult {
  migrated: number;
  failed: number;
}

/**
 * One-time migration: copies PrismOS data from localStorage into the database through the DAL.
 * Called on first DB-mode boot when localStorage has data.
 *
 * Each record is read as the localStorage DAL reads it (parsed, older shapes upgraded) and copied
 * on its own, so one the database refuses is counted and the rest still go. The migration is marked
 * done only when nothing failed; the next boot tries again and skips the records already copied.
 */
export async function migrateLocalStorageToDb(dal: DataAccessLayer): Promise<MigrationResult> {
  const result: MigrationResult = { migrated: 0, failed: 0 };
  // Legacy project gate decisions become gate reviews first, so they migrate with the reviews.
  upgradeLegacyGateDecisions();
  // OKRs older versions kept in the portfolio settings become objectives first, so they migrate as
  // records. If this fails they go up inside the settings, and the next hydrate moves them there.
  try {
    await moveLegacyOkrs(localStorageDAL, new Date().toISOString());
  } catch (error) {
    console.error('[migrate-localstorage] Could not move the portfolio OKRs into objectives.', error);
  }

  async function copy<T extends { id: string }>(
    label: string,
    local: T[],
    stored: () => Promise<{ id: string }[]>,
    create: (record: T) => Promise<unknown>,
  ): Promise<void> {
    let copied: Set<string>;
    try {
      copied = new Set((await stored()).map((record) => record.id));
    } catch (error) {
      result.failed += local.length;
      console.error(`[migrate-localstorage] Could not read the stored ${label}s.`, error);
      return;
    }
    for (const record of local) {
      if (copied.has(record.id)) continue;
      try {
        await create(record);
        result.migrated++;
      } catch (error) {
        result.failed++;
        console.error(`[migrate-localstorage] Could not copy ${label} ${record.id}.`, error);
      }
    }
  }

  await copy('project', await localStorageDAL.projects.list(), () => dal.projects.list(), (project) => dal.projects.create(project));
  await copy('idea', await localStorageDAL.ideas.list(), () => dal.ideas.list(), (idea) => dal.ideas.create(idea));

  // The portfolio, or one built from the settings an older version kept on their own.
  const legacySettings = portfolioSettingsDAL.get();
  const portfolio = portfolioDAL.get() ?? (legacySettings ? makeMigratedPortfolio(legacySettings) : null);
  if (portfolio) {
    try {
      await dal.portfolio.upsert(portfolio);
      result.migrated++;
    } catch (error) {
      result.failed++;
      console.error('[migrate-localstorage] Could not copy the portfolio.', error);
    }
  }

  await copy('gate review', await localStorageDAL.gateReviews.list(), () => dal.gateReviews.list(), (review) => dal.gateReviews.create(review));
  await copy('scenario', await localStorageDAL.scenarios.list(), () => dal.scenarios.list(), (scenario) => dal.scenarios.create(scenario));
  // Read as the localStorage DAL reads them, so one saved before G-06 gets its type.
  await copy('post-launch review', postLaunchReviewsDAL.list(), () => dal.postLaunchReviews.list(), (review) => dal.postLaunchReviews.create(review));
  // Objectives after the portfolio they belong to; scorecards after their projects.
  await copy('objective', objectivesDAL.list(), () => dal.objectives.list(), (objective) => dal.objectives.create(objective));
  await copy('scorecard', scorecardsDAL.list(), () => dal.scorecards.list(), (scorecard) => dal.scorecards.create(scorecard));

  // Does NOT migrate prismos-ui-settings — those stay in localStorage (device-local)

  if (result.failed === 0) await dal.settings.set('prismos-migration-done', true);
  return result;
}
