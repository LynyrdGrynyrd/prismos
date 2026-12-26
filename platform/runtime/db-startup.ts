import { isDbMode, readAuthUrl, validateEnv } from '@/platform/runtime/env-check';

/**
 * Checks DB mode's environment and migrates the database, from register() in instrumentation.ts.
 * Next only logs a register() failure and then answers every request with a 500, so a failed
 * check or migration exits instead. Node runtime only: the Edge runtime has no process.exit.
 */
export async function prepareDbMode(): Promise<void> {
  // db/migrate and db/client load libsql's native binary, so they are imported only in DB mode.
  if (!isDbMode()) return;
  try {
    validateEnv();
    // https only outside localhost (readAuthUrl): a server others reach, where a client could name its own address.
    if (readAuthUrl().protocol === 'https:' && !process.env.PRISMOS_TRUSTED_IP_HEADER?.trim()) {
      console.warn('PRISMOS_TRUSTED_IP_HEADER is not set. Unless a proxy in front replaces X-Forwarded-For, a client can dodge the sign-in limits. See docs/self-hosting.md.');
    }
    const { runMigrations } = await import('@/db/migrate');
    // Drizzle reads the last applied migration outside its batch, so two instances starting on one
    // database can both apply it and one fails. The batch rolled back; the retry finds it applied.
    await runMigrations().catch(() => runMigrations());
    const { hasAccounts, keepDailyCopies } = await import('@/db/backup');
    // Until the first account exists, only the owner's email may create it.
    if (!process.env.PRISMOS_OWNER_EMAIL?.trim()) {
      const { getDbClient } = await import('@/db/client');
      const client = getDbClient();
      if (!client || !(await hasAccounts(client))) {
        throw new Error('PRISMOS_OWNER_EMAIL is required until the first account exists: only that email can create it.');
      }
    }
    await keepDailyCopies();
  } catch (error) {
    console.error('PrismOS cannot start:', error);
    process.exit(1);
  }
}
