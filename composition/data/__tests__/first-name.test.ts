import { describe, expect, it } from 'vitest';
import { STORED_KEYS, STORAGE_KEYS } from '@/platform/storage/client-storage';
import { DEFAULT_PORTFOLIO_NAME, PortfolioSchema, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import { exportToJson, importFromJson } from '../import-export';
import { DEMO_SEEDED_SETTING, MIGRATION_DONE_SETTING } from '../setting-keys';
import { storeSnapshot } from '../store-snapshot';

/**
 * The product's first name. Browsers hold people's portfolios under it, and their backup files say it, so
 * the code keeps it there for good: with another name the app would find nothing, take its user for a
 * first visitor and show sample data. In two halves, so that no search and replace changes this file
 * along with the code it checks.
 */
const FIRST_NAME = ['prism', 'os'].join('');

describe('names that people’s data is stored under', () => {
  it('keeps every key of the browser’s storage', () => {
    expect(STORAGE_KEYS).toEqual({
      projects: `${FIRST_NAME}-prism-projects`,
      ideas: `${FIRST_NAME}-prism-ideas`,
      portfolio: `${FIRST_NAME}-prism-portfolio`,
      portfolioSettings: `${FIRST_NAME}-portfolio-settings`,
      gateReviews: `${FIRST_NAME}-gate-reviews`,
      scenarios: `${FIRST_NAME}-scenarios`,
      postLaunchReviews: `${FIRST_NAME}-post-launch-reviews`,
      objectives: `${FIRST_NAME}-objectives`,
      scorecards: `${FIRST_NAME}-scorecards`,
    });
    const others = ['portfolio-analytics', 'reviewer-name', 'previous-data', 'data-format', 'gate-drafts', 'storage-notice-dismissed', 'app-settings', 'ui-settings', 'welcome-dismissed'];
    expect(new Set(STORED_KEYS)).toEqual(new Set([...Object.values(STORAGE_KEYS), ...others.map((key) => `${FIRST_NAME}-${key}`)]));
  });

  // Under another name, the sample data would come back to a browser emptied on purpose, and a team's
  // database would take in a browser's old copy a second time.
  it('keeps the two marks that a setup is done', () => {
    expect([DEMO_SEEDED_SETTING, MIGRATION_DONE_SETTING]).toEqual([`${FIRST_NAME}-demo-seeded`, `${FIRST_NAME}-migration-done`]);
  });

  it('writes the mark into a backup file that every version reads', () => {
    const file = exportToJson(storeSnapshot());
    expect(JSON.parse(file)).toMatchObject({ _type: `${FIRST_NAME}-export` });
    expect(importFromJson(file)).not.toHaveProperty('error');
    expect(importFromJson(file.replace(`${FIRST_NAME}-export`, 'other-export'))).toHaveProperty('error');
  });

  // The review pack prints it, and no screen can change it.
  it('reads a portfolio that started under that name as one of today, and leaves any other name', () => {
    const portfolio = makeEmptyPortfolio(DEFAULT_PORTFOLIO_SETTINGS);
    const read = (name: string) => PortfolioSchema.parse({ ...portfolio, name }).name;
    expect(read(['Prism', 'OS Portfolio'].join(''))).toBe(DEFAULT_PORTFOLIO_NAME);
    expect(read('Coatings')).toBe('Coatings');
  });
});
