const BASE = 'https://prismos.invalid';

/**
 * Where sign-in goes next (X-06): a path of this app, or the dashboard. The value is resolved as a
 * browser resolves it, which drops tabs and line breaks and reads "\\" as "/", so "/<tab>/host" and
 * "/\\host" go to the dashboard like "//host". Resolving also collapses "/x/..//host" to "//host",
 * which a browser reads as another site, so the resolved path is checked too.
 */
export function safeCallbackUrl(value: string | null): string {
  if (!value?.startsWith('/') || !URL.canParse(value, BASE)) return '/dashboard';
  const url = new URL(value, BASE);
  return url.origin === BASE && !url.pathname.startsWith('//') ? `${url.pathname}${url.search}${url.hash}` : '/dashboard';
}
