import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import * as dbSchema from '@/db/schema';

const MIGRATIONS = path.resolve(process.cwd(), 'drizzle');

export interface OlderDatabase {
  client: Client;
  db: LibSQLDatabase<typeof dbSchema>;
  /** Runs the migration under test and every one after it, as `npm run db:migrate` would. */
  migrateToCurrent: () => Promise<void>;
  close: () => void;
}

/**
 * A database migrated up to the migration before `migration`, for a test to fill with the rows
 * an older version wrote. The migrator applies only migrations newer than the last one applied,
 * so the copy drops `migration` and every migration after it.
 */
export async function openOlderDatabase(migration: string): Promise<OlderDatabase> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prismos-migration-'));
  const older = path.join(dir, 'older');
  fs.cpSync(MIGRATIONS, older, { recursive: true });
  const journalPath = path.join(older, 'meta', '_journal.json');
  const journal = JSON.parse(fs.readFileSync(journalPath, 'utf-8')) as { entries: { tag: string }[] };
  const cut = journal.entries.findIndex((entry) => entry.tag === migration);
  if (cut === -1) throw new Error(`No migration ${migration} in drizzle/meta/_journal.json`);
  for (const entry of journal.entries.slice(cut)) fs.rmSync(path.join(older, `${entry.tag}.sql`));
  journal.entries = journal.entries.slice(0, cut);
  fs.writeFileSync(journalPath, JSON.stringify(journal));

  const client = createClient({ url: `file:${path.join(dir, 'older.db')}` });
  const db = drizzle(client, { schema: dbSchema });
  await migrate(db, { migrationsFolder: older });
  return {
    client,
    db,
    migrateToCurrent: () => migrate(db, { migrationsFolder: MIGRATIONS }),
    close: () => {
      client.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
