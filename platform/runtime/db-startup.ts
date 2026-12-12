import { validateEnv } from '@/platform/runtime/env-check';

/**
 * Checks DB mode's environment and migrates the database, from register() in instrumentation.ts.
 * Next only logs a register() failure and then answers every request with a 500, so a failed
 * check or migration exits instead. Node runtime only: the Edge runtime has no process.exit.
 */
export async function prepareDbMode(): Promise<void> {
  // Read here rather than through isDbMode, whose module loads libsql's native binary:
  // a localStorage deployment never loads it.
  const dbUrl = process.env.PRISMOS_DB;
  if (!dbUrl || dbUrl === 'localStorage') return;
  try {
    validateEnv();
    const { runMigrations } = await import('@/db/migrate');
    // Drizzle reads the last applied migration outside its batch, so two instances starting on one
    // database can both apply it and one fails. The batch rolled back; the retry finds it applied.
    await runMigrations().catch(() => runMigrations());
  } catch (error) {
    console.error('PrismOS cannot start:', error);
    process.exit(1);
  }
}
