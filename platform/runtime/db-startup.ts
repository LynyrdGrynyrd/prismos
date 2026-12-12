import { isDbMode } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { validateEnv } from '@/platform/runtime/env-check';

/**
 * Checks DB mode's environment and migrates the database, from register() in instrumentation.ts.
 * Next only logs a register() failure and then answers every request with a 500, so a failed
 * check or migration exits instead. Node runtime only: the Edge runtime has no process.exit.
 */
export async function prepareDbMode(): Promise<void> {
  if (!isDbMode()) return;
  try {
    validateEnv();
    await runMigrations();
  } catch (error) {
    console.error('PrismOS cannot start:', error);
    process.exit(1);
  }
}
