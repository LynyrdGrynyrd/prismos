import { migrate } from 'drizzle-orm/libsql/migrator';
import { getDb } from './client';

export async function runMigrations(): Promise<void> {
  const db = getDb();
  if (!db) {
    console.log('No database configured — skipping migrations.');
    return;
  }

  console.log('Running database migrations...');
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('Migrations complete.');
}
