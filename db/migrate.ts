import { readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Client } from '@libsql/client';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import packageJson from '@/package.json';
import { backupsFolder, copyDatabase, hasAccounts } from './backup';
import { getDb, getDbClient } from './client';

/**
 * Brings the database up to this version, and copies one that people use to `backups/before-<version>.db` first.
 * Throws, with the database as it was, when a newer version has used it or when it cannot be copied.
 */
export async function runMigrations(migrationsFolder = './drizzle'): Promise<void> {
  const db = getDb();
  const client = getDbClient();
  if (!db || !client) {
    console.log('No database configured — skipping migrations.');
    return;
  }

  // Drizzle's own table, made as it makes it. The index lets each migration in once: Drizzle looks up the
  // last one before it starts, so of two servers starting together both would apply it.
  await client.execute('CREATE TABLE IF NOT EXISTS __drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)');
  await client.execute('CREATE UNIQUE INDEX IF NOT EXISTS __drizzle_migrations_once ON __drizzle_migrations (created_at)');

  const known = readMigrationFiles({ migrationsFolder }).map((migration) => migration.folderMillis);
  const applied = async () => (await client.execute('SELECT created_at FROM __drizzle_migrations')).rows.map((row) => Number(row['created_at']));
  if ((await applied()).some((migration) => !known.includes(migration))) throw new Error(await usedByNewerVersion(client));

  // Drizzle applies what is newer than the last one applied.
  const waiting = async () => Math.max(...known) > Math.max(...(await applied()));
  if ((await waiting()) && (await hasAccounts(client))) {
    try {
      // Asked again once the copy is made: another server may have migrated the database just before.
      await copyDatabase(client, `before-${packageJson.version}.db`, waiting);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`The database was not updated, since no copy of it could be made first. ${reason}`, { cause: error });
    }
  }

  console.log('Running database migrations...');
  await migrate(db, { migrationsFolder });
  console.log('Migrations complete.');
}

async function usedByNewerVersion(client: Client): Promise<string> {
  const folder = await backupsFolder(client);
  // No folder means no copies.
  const names = folder === null ? [] : await readdir(folder).catch(() => []);
  const byVersion = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });
  // The first update after this version is the one that took the database away from it.
  const [copy] = names.filter((name) => /^before-\d.*\.db$/.test(name) && byVersion(name, `before-${packageJson.version}.db`) > 0).sort(byVersion);
  return `This database was last used by a newer PrismOS. Start that version, or restore the copy made before the update${copy === undefined ? '' : `: ${path.join(folder ?? '', copy)}`}.`;
}
