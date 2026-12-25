import { APP_BUILD } from './app-version';

export const NEW_ISSUE = 'https://github.com/LynyrdGrynyrd/prismos/issues/new';

/** GitHub refuses an address past about 8,000 characters, and its sign-in page takes this one encoded twice. */
const ISSUE_BODY_MAX = 2_500;

/**
 * A new GitHub issue with an error filled in, for the user to read and send. Issues are public, so it
 * leaves out the ids in addresses, the address the app runs at, and what a message holds in double
 * quotes, which is where JSON.parse repeats what it read. The user reads the rest before sending it.
 */
export function issueUrl(error: unknown): string {
  const { origin, pathname } = window.location;
  const projectId = /^\/pipeline\/([^/]+)/.exec(pathname)?.[1];
  const withoutIds = (text: string) => (projectId ? text.replaceAll(projectId, '[id]') : text);
  const message = String(error);
  // From the first quote to the last: a quoted value can hold quotes of its own.
  const unquoted = message.replace(/["“][\s\S]*["”]/, '"…"');
  const details = withoutIds(errorDetails(error).replaceAll(message, () => unquoted))
    .replaceAll(origin, '')
    .replace(/(\/api\/dal\/[\w-]+\/)[^\s?)]+/g, '$1[id]')
    .slice(0, ISSUE_BODY_MAX);
  const title = `${error instanceof Error ? error.name : 'Error'} on ${withoutIds(pathname)}`;
  return `${NEW_ISSUE}?${new URLSearchParams({ title, body: `\`\`\`\n${details}\n\`\`\`` })}`;
}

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
