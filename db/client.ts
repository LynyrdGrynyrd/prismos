import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

let _client: Client | null = null;
let _db: LibSQLDatabase<typeof schema> | null = null;

export function getDbClient(): Client | null {
  if (_client) return _client;

  const dbUrl = process.env.PRISMOS_DB;
  if (!dbUrl || dbUrl === 'localStorage') return null;

  const authToken = process.env.PRISMOS_DB_TOKEN;
  _client = createClient({
    url: dbUrl,
    ...(authToken === undefined ? {} : { authToken }),
  });

  // SQLite PRAGMAs for correctness and performance
  _client.execute('PRAGMA foreign_keys = ON');
  _client.execute('PRAGMA journal_mode = WAL');
  _client.execute('PRAGMA synchronous = NORMAL');

  return _client;
}

export function getDb(): LibSQLDatabase<typeof schema> | null {
  if (_db) return _db;
  const client = getDbClient();
  if (!client) return null;
  _db = drizzle(client, { schema });
  return _db;
}

export function isDbMode(): boolean {
  const dbUrl = process.env.PRISMOS_DB;
  return !!dbUrl && dbUrl !== 'localStorage';
}
