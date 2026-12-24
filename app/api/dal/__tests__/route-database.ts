import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, vi } from 'vitest';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';

/**
 * A fresh, migrated database behind the DAL routes, opened as the server opens it (`getDb`), for a
 * test file that mocks nothing but the session. Call it once, at the top of `beforeAll`.
 */
export async function openRouteDatabase(): Promise<{ db: Db; dal: ServerDAL }> {
  const dir = mkdtempSync(path.join(tmpdir(), 'prismos-routes-'));
  vi.stubEnv('PRISMOS_DB', `file:${path.join(dir, 'routes.db')}`);
  const { getDb, getDbClient } = await import('@/db/client');
  const { migrate } = await import('drizzle-orm/libsql/migrator');
  const db = getDb();
  if (!db) throw new Error('No database');
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  close = () => {
    getDbClient()?.close();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  };
  return { db, dal: createDrizzleDAL(db) };
}

let close: () => void = () => undefined;
afterAll(() => close());

/** Calls a route handler as Next does: the request, and its URL's last part as `id`. */
export function call(
  handler: (req: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>,
  method: string,
  url: string,
  { body, headers }: { body?: unknown; headers?: Record<string, string> } = {},
): Promise<Response> {
  const request = new Request(`http://localhost/api/dal/${url}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  return handler(request, { params: Promise.resolve({ id: decodeURIComponent(url.split('/').pop() ?? '') }) });
}
