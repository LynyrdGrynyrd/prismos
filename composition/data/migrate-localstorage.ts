import type { DataAccessLayer } from './dal';
import { localStorageDAL, readLegacyPortfolioSettings, upgradeLegacyGateDecisions } from './dal-client';
import { moveLegacyOkrs } from './move-legacy-okrs';
import { withoutOrphans } from './replace-all-snapshot';
import { MIGRATION_DONE_SETTING } from './setting-keys';
import { DEFAULT_PORTFOLIO_NAME, type Portfolio, type PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';

function makeMigratedPortfolio(settings: PortfolioSettings): Portfolio {
  const now = new Date().toISOString();

  return {
    id: 'portfolio-default',
    name: DEFAULT_PORTFOLIO_NAME,
    description: '',
    createdAt: now,
    updatedAt: now,
    strategicBuckets: settings.strategicBuckets,
    settings,
  };
}

/** What a first DB-mode boot copied, how many records the database refused, and how many a deleted project had left behind. */
export interface MigrationResult {
  migrated: number;
  failed: number;
  orphans: number;
}

/**
 * One-time migration: copies Pippin data from localStorage into the database through the DAL.
 * Called on first DB-mode boot when localStorage has data.
 *
 * Each record is read as the localStorage DAL reads it (parsed, older shapes upgraded) and copied
 * on its own, so one the database refuses is counted and the rest still go. It adds what the
 * database does not hold and changes nothing that it does, and it runs once: a second run would
 * bring back what the team has deleted since.
 */
export async function migrateLocalStorageToDb(dal: DataAccessLayer): Promise<MigrationResult> {
  const result: MigrationResult = { migrated: 0, failed: 0, orphans: 0 };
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

  const projects = await localStorageDAL.projects.list();
  const { data: local, dropped } = withoutOrphans({
    projects,
    gateReviews: await localStorageDAL.gateReviews.list(),
    postLaunchReviews: await localStorageDAL.postLaunchReviews.list(),
    scenarios: await localStorageDAL.scenarios.list(),
    scorecards: await localStorageDAL.scorecards.list(),
  });
  result.orphans = dropped;

  await copy('project', projects, () => dal.projects.list(), (project) => dal.projects.create(project));
  await copy('idea', await localStorageDAL.ideas.list(), () => dal.ideas.list(), (idea) => dal.ideas.create(idea));

  // The portfolio, or one built from the settings an older version kept on their own; the team's own settings stay.
  const legacySettings = readLegacyPortfolioSettings();
  const portfolio = (await localStorageDAL.portfolio.get()) ?? (legacySettings ? makeMigratedPortfolio(legacySettings) : null);
  if (portfolio) {
    try {
      if (!(await dal.portfolio.get())) {
        await dal.portfolio.upsert(portfolio);
        result.migrated++;
      }
    } catch (error) {
      result.failed++;
      console.error('[migrate-localstorage] Could not copy the portfolio.', error);
    }
  }

  await copy('gate review', local.gateReviews, () => dal.gateReviews.list(), (review) => dal.gateReviews.create(review));
  await copy('scenario', local.scenarios, () => dal.scenarios.list(), (scenario) => dal.scenarios.create(scenario));
  await copy('post-launch review', local.postLaunchReviews, () => dal.postLaunchReviews.list(), (review) => dal.postLaunchReviews.create(review));
  // Objectives after the portfolio they belong to; scorecards after their projects.
  await copy('objective', await localStorageDAL.objectives.list(), () => dal.objectives.list(), (objective) => dal.objectives.create(objective));
  await copy('scorecard', local.scorecards, () => dal.scorecards.list(), (scorecard) => dal.scorecards.create(scorecard));

  // Does NOT migrate prismos-ui-settings — those stay in localStorage (device-local)

  await dal.settings.set(MIGRATION_DONE_SETTING, true);
  return result;
}
