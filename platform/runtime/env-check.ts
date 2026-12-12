/**
 * Startup environment validation for DB mode, run by prepareDbMode (db-startup.ts) before migrations.
 * Throws when a variable DB mode needs is missing.
 */
export function validateEnv(): void {
  const dbUrl = process.env.PRISMOS_DB;
  if (!dbUrl || dbUrl === 'localStorage') return;

  if (!process.env.BETTER_AUTH_SECRET) {
    throw new Error('BETTER_AUTH_SECRET is required when PRISMOS_DB is set. Generate one: openssl rand -base64 32');
  }

  if (!process.env.BETTER_AUTH_URL) {
    throw new Error('BETTER_AUTH_URL is required when PRISMOS_DB is set. Example: https://your-domain.com');
  }
}
