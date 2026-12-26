import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { databaseUrl } from '@/platform/runtime/env-check';
import { fileClient } from './file-client';
import * as schema from './schema';

/** The Drizzle database over the app's schema. */
export type Db = LibSQLDatabase<typeof schema>;

/** How long a write waits for another process that is writing the same file, before SQLITE_BUSY. */
const BUSY_TIMEOUT_MS = 5_000;

let _client: Client | null = null;
let _db: Db | null = null;

export function getDbClient(): Client | null {
  if (_client) return _client;

  const dbUrl = databaseUrl();
  if (!dbUrl) return null;

  const authToken = process.env.PRISMOS_DB_TOKEN;
  const client = createClient({
    url: dbUrl,
    // A file gets one connection, which db/file-client.ts sets up and queues for.
    ...(dbUrl.startsWith('file:') ? { concurrency: 1, timeout: BUSY_TIMEOUT_MS } : {}),
    ...(authToken === undefined ? {} : { authToken }),
  });
  // A remote database (Turso) sets itself up and queues its writers.
  _client = client.protocol === 'file' ? fileClient(client) : client;
  return _client;
}

export function getDb(): Db | null {
  if (_db) return _db;
  const client = getDbClient();
  if (!client) return null;
  _db = drizzle(client, { schema });
  return _db;
}
