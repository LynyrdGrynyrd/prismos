/**
 * Applies the Drizzle migrations in ./drizzle to the database in PIPPIN_DB.
 * The server also applies them as it starts (register() in instrumentation.ts); this applies them without one.
 *
 * Usage: PIPPIN_DB=file:./data/portfolio.db npm run db:migrate
 */

import { runMigrations } from './migrate';

// The libsql client keeps the process alive, so exit once the migrations are applied.
runMigrations().then(() => process.exit(0));
