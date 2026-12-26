/** Each kind of shared record's localStorage key, for the localStorage DAL and whatever reports on it. */
export const STORAGE_KEYS = {
  projects: 'prismos-prism-projects',
  ideas: 'prismos-prism-ideas',
  portfolio: 'prismos-prism-portfolio',
  portfolioSettings: 'prismos-portfolio-settings',
  gateReviews: 'prismos-gate-reviews',
  scenarios: 'prismos-scenarios',
  postLaunchReviews: 'prismos-post-launch-reviews',
  objectives: 'prismos-objectives',
  scorecards: 'prismos-scorecards',
} as const;

/** Shared portfolio data: the localStorage DAL's keys. */
export const SHARED_DATA_KEYS = Object.values(STORAGE_KEYS);

/**
 * Revenue and the gridlock threshold as a browser kept them before they joined the portfolio
 * settings; the localStorage DAL still reads it for settings that have neither.
 */
export const LEGACY_ANALYTICS_KEY = 'prismos-portfolio-analytics';

/** The name this browser last signed a review with, filled in on the next review. */
export const REVIEWER_NAME_KEY = 'prismos-reviewer-name';

/** What the last import, sample data, Start Fresh or Clear All replaced, kept so it can be put back (composition/data/previous-data.ts): in DB mode in the tab's sessionStorage. */
export const PREVIOUS_DATA_KEY = 'prismos-previous-data';

/** The version of the record shapes the shared data was last saved in (composition/data/data-format.ts), so an older page never saves over newer data. */
export const DATA_FORMAT_KEY = 'prismos-data-format';

/** Gate reviews begun and not recorded yet (modules/gates/ui/kept-draft.ts). */
export const GATE_DRAFTS_KEY = 'prismos-gate-drafts';

/** Set once the warning that this browser may delete the data was answered (composition/data/ui/ShortLivedStorageNotice.tsx). */
export const STORAGE_NOTICE_KEY = 'prismos-storage-notice-dismissed';

/** Per-browser data that Clear All and Start Fresh also remove. */
export const BROWSER_DATA_KEYS = [REVIEWER_NAME_KEY, LEGACY_ANALYTICS_KEY, GATE_DRAFTS_KEY] as const;

/**
 * Every localStorage key Pippin uses. They keep the app's first name, since browsers hold people's data
 * under it. A test fails when the source names a key missing here.
 */
export const STORED_KEYS = [
  ...SHARED_DATA_KEYS,
  ...BROWSER_DATA_KEYS,
  PREVIOUS_DATA_KEY,
  DATA_FORMAT_KEY,
  'prismos-app-settings',
  'prismos-ui-settings',
  'prismos-welcome-dismissed',
  STORAGE_NOTICE_KEY,
] as const;

/** Called at sign-out. */
export function clearSharedData(): void {
  if (typeof window === 'undefined') return;

  for (const key of SHARED_DATA_KEYS) {
    window.localStorage.removeItem(key);
  }
  window.sessionStorage.removeItem(PREVIOUS_DATA_KEY);
}
