/** Shared portfolio data: the localStorage DAL's keys. */
export const SHARED_DATA_KEYS = [
  'prismos-prism-projects',
  'prismos-prism-ideas',
  'prismos-prism-portfolio',
  'prismos-portfolio-settings',
  'prismos-gate-reviews',
  'prismos-scenarios',
  'prismos-post-launch-reviews',
  'prismos-objectives',
  'prismos-scorecards',
] as const;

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
