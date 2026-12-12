/**
 * Applies the Drizzle migrations in ./drizzle to the database in PRISMOS_DB.
 * The server also applies them as it starts (register() in instrumentation.ts); this applies them without one.
 *
 * Usage: PRISMOS_DB=file:./data/prismos.db npm run db:migrate
 */

import { runMigrations } from './migrate';

// The libsql client keeps the process alive, so exit once the migrations are applied.
runMigrations().then(() => process.exit(0));
