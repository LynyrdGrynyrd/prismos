import { APP_BUILD } from './app-version';

/** What a user can paste into a bug report. It holds the path but no query string, and none of their data. */
export function errorDetails(error: unknown, now = new Date()): string {
  const { digest, stack } = error instanceof Error ? (error as Error & { digest?: string }) : {};
  return [
    `PrismOS ${APP_BUILD}`,
    `Page: ${window.location.pathname}`,
    `Time: ${now.toISOString()}`,
    `Browser: ${navigator.userAgent}`,
    `Error: ${String(error)}`,
    ...(digest ? [`Digest: ${digest}`] : []),
    // Chrome's stack repeats the message on its first line.
    ...(stack ? [stack.replace(`${String(error)}\n`, '')] : []),
  ].join('\n');
}
