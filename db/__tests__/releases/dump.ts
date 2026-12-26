/**
 * Writes what a release stores, for `previous-release.test.ts` to open with later code: the database as
 * SQL, and what that release read from it. Run it once for each release, on the release's own commit:
 *
 *   npx tsx db/__tests__/releases/dump.ts
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import packageJson from '../../../package.json' with { type: 'json' };

const dir = mkdtempSync(path.join(tmpdir(), 'release-dump-'));
Object.assign(process.env, {
  PRISMOS_DB: `file:${path.join(dir, 'release.db')}`,
  BETTER_AUTH_SECRET: 'only-for-the-database-of-this-test',
  BETTER_AUTH_URL: 'http://localhost:3000',
  PRISMOS_OWNER_EMAIL: 'owner@example.test',
});

async function dump(): Promise<void> {
  const [{ runMigrations }, { getDb, getDbClient }, { auth }, { createDrizzleDAL }, { DEMO_SETS }] = await Promise.all([
    import('@/db/migrate'),
    import('@/db/client'),
    import('@/platform/auth/auth'),
    import('@/composition/data/dal-server'),
    import('@/composition/demo/demo-sets'),
  ]);
  await runMigrations();
  const db = getDb();
  const client = getDbClient();
  if (!db || !client || !auth) throw new Error('No database');
  await auth.api.signUpEmail({ body: { name: 'Owner', email: 'owner@example.test', password: 'correct-horse-battery-9' } });

  const dal = createDrizzleDAL(db);
  const [{ projects, ideas, portfolio, gateReviews, objectives, scorecards }] = DEMO_SETS;
  await dal.replaceAll({
    projects, ideas, portfolio, gateReviews, objectives, scorecards,
    scenarios: [{ id: 'scenario-1', name: 'More for electrification', includedProjectIds: projects.slice(0, 3).map(({ id }) => id), createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' }],
    postLaunchReviews: [],
  });

  const { rows: tables } = await client.execute("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
  const { rows: indexes } = await client.execute("SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL ORDER BY name");
  const lines: string[] = [];
  for (const { name, sql } of tables) {
    lines.push(`${String(sql)};`);
    const { rows: columns } = await client.execute(`SELECT name FROM pragma_table_info('${String(name)}')`);
    const quoted = columns.map((column) => `quote("${String(column['name'])}")`).join(` || ', ' || `);
    const { rows } = await client.execute(`SELECT ${quoted} AS record FROM "${String(name)}"`);
    for (const { record } of rows) lines.push(`INSERT INTO "${String(name)}" VALUES (${String(record)});`);
  }
  const read = {
    projects: await dal.projects.list(),
    ideas: await dal.ideas.list(),
    portfolio: await dal.portfolio.get(),
    gateReviews: await dal.gateReviews.list(),
    scenarios: await dal.scenarios.list(),
    objectives: await dal.objectives.list(),
    scorecards: await dal.scorecards.list(),
  };
  const out = path.resolve('db/__tests__/releases', packageJson.version);
  writeFileSync(`${out}.sql`, `${[...lines, ...indexes.map(({ sql }) => `${String(sql)};`)].join('\n')}\n`);
  writeFileSync(`${out}.json`, `${JSON.stringify(read)}\n`);
  client.close();
  console.log(`${out}.sql and .json written: ${tables.length} tables, ${read.projects.length} projects.`);
}

dump().then(
  () => { rmSync(dir, { recursive: true, force: true }); process.exit(0); },
  (error: unknown) => { console.error(error); rmSync(dir, { recursive: true, force: true }); process.exit(1); },
);
