// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const RELEASES = path.join(import.meta.dirname, 'releases');
const releases = readdirSync(RELEASES).filter((file) => file.endsWith('.sql')).map((file) => file.slice(0, -'.sql'.length));

/**
 * What an update does to a team's data: a database that a release wrote (releases/dump.ts) is opened by
 * this code the way the server opens one, migrated, and read. A record may gain fields, never lose or
 * change one. When a change means to alter what is stored, say so here for the field it alters.
 */
describe.each(releases)('a database written by %s', (release) => {
  let dir: string;

  beforeEach(async () => {
    dir = mkdtempSync(path.join(tmpdir(), 'previous-release-'));
    const url = `file:${path.join(dir, 'team.db')}`;
    const client = createClient({ url });
    await client.execute('PRAGMA foreign_keys = OFF');
    await client.executeMultiple(readFileSync(path.join(RELEASES, `${release}.sql`), 'utf-8'));
    client.close();
    vi.resetModules();
    vi.stubEnv('PRISMOS_DB', url);
    vi.stubEnv('BETTER_AUTH_SECRET', 'only-for-the-database-of-this-test');
    vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const { runMigrations } = await import('@/db/migrate');
    await runMigrations();
  });

  afterEach(async () => {
    const { getDbClient } = await import('@/db/client');
    getDbClient()?.close();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it('opens with every record as it was, its values and scores included', async () => {
    const { getDb, getDbClient } = await import('@/db/client');
    const { createDrizzleDAL } = await import('@/composition/data/dal-server');
    const db = getDb();
    if (!db) throw new Error('No database');
    const dal = createDrizzleDAL(db);
    const stored = JSON.parse(readFileSync(path.join(RELEASES, `${release}.json`), 'utf-8')) as Record<string, unknown[]>;

    const read = {
      projects: await dal.projects.list(),
      ideas: await dal.ideas.list(),
      portfolio: await dal.portfolio.get(),
      gateReviews: await dal.gateReviews.list(),
      scenarios: await dal.scenarios.list(),
      objectives: await dal.objectives.list(),
      scorecards: await dal.scorecards.list(),
    };

    expect(read).toMatchObject(stored);
    expect(read.projects.length).toBeGreaterThan(0);
    expect(dal.unreadRecords()).toBe(0);

    const { deriveFinancials } = await import('@/modules/projects/model/project-lifecycle');
    for (const project of read.projects) {
      const { pv, ecv, productivityIndex } = deriveFinancials(project);
      expect([project.id, pv, ecv, productivityIndex]).toEqual([project.id, project.financials.pv, project.financials.ecv, project.financials.productivityIndex]);
    }

    expect((await getDbClient()?.execute('PRAGMA integrity_check'))?.rows[0]?.[0]).toBe('ok');
    expect((await getDbClient()?.execute('PRAGMA foreign_key_check'))?.rows).toEqual([]);
  });

  it('lets the owner sign in', async () => {
    const { auth } = await import('@/platform/auth/auth');
    const answer = await auth?.api.signInEmail({ body: { email: 'owner@example.test', password: 'correct-horse-battery-9' } });
    expect(answer?.user.email).toBe('owner@example.test');
  });
});
