/**
 * Where sign-in goes next (X-06): a path of this app, or the dashboard. "//host" and "/\host" are
 * read by browsers as another site, so they go to the dashboard too.
 */
export function safeCallbackUrl(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/dashboard';
  return value;
}
