/**
 * The database PRISMOS_DB names, or null in localStorage mode (unset, empty or 'localStorage').
 * This file does not load libsql, so a localStorage deployment can ask without loading it.
 */
export function databaseUrl(): string | null {
  const value = process.env.PRISMOS_DB;
  return value && value !== 'localStorage' ? value : null;
}

export function isDbMode(): boolean {
  return databaseUrl() !== null;
}

/**
 * Startup environment validation for DB mode, run by prepareDbMode (db-startup.ts) before migrations.
 * Throws when a variable DB mode needs is missing or unusable.
 */
export function validateEnv(): void {
  if (!isDbMode()) return;

  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error('BETTER_AUTH_SECRET is required when PRISMOS_DB is set. Generate one: openssl rand -base64 32');
  }
  // Compose takes a comment after the equals sign as the value, and whoever knows the secret can sign links and sessions.
  if (secret.length < 32 || /\s/.test(secret)) {
    throw new Error('BETTER_AUTH_SECRET must have at least 32 characters and no space. Generate one: openssl rand -base64 32');
  }

  readAuthUrl();
}

/**
 * BETTER_AUTH_URL as DB mode needs it: set, and https outside localhost, since passkeys need
 * a secure origin and are bound to its host. Throws otherwise, so the server stops at start.
 */
export function readAuthUrl(): URL {
  const value = process.env.BETTER_AUTH_URL;
  if (!value) throw new Error('BETTER_AUTH_URL is required when PRISMOS_DB is set. Example: https://your-domain.com');
  const url = URL.canParse(value) ? new URL(value) : null;
  const local = url?.hostname === 'localhost' || url?.hostname === '127.0.0.1' || url?.hostname === '[::1]';
  if (!url || !(url.protocol === 'https:' || (local && url.protocol === 'http:'))) {
    throw new Error('BETTER_AUTH_URL must be an https URL, such as https://your-domain.com (http only on localhost, 127.0.0.1 or [::1]).');
  }
  return url;
}
