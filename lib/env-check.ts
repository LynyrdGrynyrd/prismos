/**
 * Startup environment validation. Called by start.js before migrations or Next.js.
 * Exits with human-readable error if required vars are missing in DB mode.
 */
export function validateEnv(): void {
  const dbUrl = process.env.PRISMOS_DB;
  if (!dbUrl || dbUrl === 'localStorage') return;

  if (!process.env.BETTER_AUTH_SECRET) {
    console.error('ERROR: BETTER_AUTH_SECRET is required when PRISMOS_DB is set.');
    console.error('Generate one: openssl rand -base64 32');
    process.exit(1);
  }

  if (!process.env.BETTER_AUTH_URL) {
    console.error('ERROR: BETTER_AUTH_URL is required when PRISMOS_DB is set.');
    console.error('Example: https://your-domain.com');
    process.exit(1);
  }
}
