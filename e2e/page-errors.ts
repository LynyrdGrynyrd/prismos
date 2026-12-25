import type { Page } from '@playwright/test';

/**
 * What Firefox and WebKit write when a page is left while a request of its own is still out. Chromium drops
 * the request without a word, so there every line counts.
 */
const LEFT_BEHIND = [
  // Firefox stops the page's requests before `pagehide`, and Next logs the one a link had started.
  /^Failed to fetch RSC payload for /,
  // WebKit refuses the pages Next was still fetching ahead as the next one loads.
  /^Fetch API cannot load .*[?&]_rsc=.* due to access control checks\.$/,
  // Firefox, for a font stopped halfway: NS_BINDING_ABORTED.
  /downloadable font: download failed .*status=2152398850/,
];

/** Adds the page's console errors and uncaught exceptions to `errors` as they come. */
export function collectErrors(page: Page, errors: string[]): void {
  const chromium = page.context().browser()?.browserType().name() === 'chromium';
  const add = (text: string) => {
    if (chromium || !LEFT_BEHIND.some((line) => line.test(text))) errors.push(text);
  };
  page.on('console', (message) => message.type() === 'error' && add(message.text()));
  // Playwright cuts WebKit's text at its first colon, and calls the first half the error's name.
  page.on('pageerror', (error) => add(`${error.name}: ${error.message}`));
}
