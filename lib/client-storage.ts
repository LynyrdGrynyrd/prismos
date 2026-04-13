const SHARED_PRISMOS_STORAGE_KEYS = [
  'prismos-prism-projects',
  'prismos-prism-ideas',
  'prismos-prism-portfolio',
  'prismos-portfolio-settings',
  'prismos-gate-reviews',
  'prismos-scenarios',
  'prismos-post-launch-reviews',
] as const;

export function clearSharedPrismosData(): void {
  if (typeof window === 'undefined') return;

  for (const key of SHARED_PRISMOS_STORAGE_KEYS) {
    window.localStorage.removeItem(key);
  }
}
