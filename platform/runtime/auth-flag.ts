/**
 * Auth (and DB mode) is on only when NEXT_PUBLIC_AUTH_ENABLED is exactly "true", so "false" stays off.
 * Next inlines the dot form at build time. A function, not a constant, so tests can stub the variable.
 */
export function isAuthEnabled(): boolean {
  // eslint-disable-next-line no-restricted-syntax -- the one place that reads the flag
  return process.env.NEXT_PUBLIC_AUTH_ENABLED === 'true';
}
