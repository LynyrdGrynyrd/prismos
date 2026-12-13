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

/** Per-browser data that Clear All and Start Fresh also remove. */
export const BROWSER_DATA_KEYS = ['prismos-reviewer-name', 'prismos-portfolio-analytics'] as const;

/** Every localStorage key PrismOS uses. A test fails when the source names a prismos- key missing here. */
export const PRISMOS_KEYS = [
  ...SHARED_DATA_KEYS,
  ...BROWSER_DATA_KEYS,
  'prismos-app-settings',
  'prismos-ui-settings',
  'prismos-welcome-dismissed',
  'prismos-group-mode-callout-dismissed',
] as const;

export function clearSharedPrismosData(): void {
  if (typeof window === 'undefined') return;

  for (const key of SHARED_DATA_KEYS) {
    window.localStorage.removeItem(key);
  }
}
