/** The build in this browser, written into the bundle by next.config.ts. */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown';

/** Short commit id; absent when the build had no repository or commit variable to read it from. */
export const APP_COMMIT = process.env.NEXT_PUBLIC_GIT_SHA?.slice(0, 7);

/** "0.4.0 (1a2b3c4)" */
export const APP_BUILD = APP_COMMIT ? `${APP_VERSION} (${APP_COMMIT})` : APP_VERSION;
