// @vitest-environment node
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { beforeAll, expect, it, vi } from 'vitest';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import type { ServerDAL } from '@/composition/data/dal-server';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { call, openRouteDatabase } from './route-database';

vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'd1', name: 'Dana Director', role: 'director' }) }));

import { POST } from '@/app/api/dal/replace-all/route';

let dal: ServerDAL;
beforeAll(async () => {
  ({ dal } = await openRouteDatabase());
});

it('copies the database before all of it is replaced', async () => {
  await dal.projects.create(makeProject({ id: 'old' }));
  const body = { projects: [], ideas: [], portfolio: DEMO_PORTFOLIO, gateReviews: [], postLaunchReviews: [], scenarios: [] };

  expect((await call(POST, 'POST', 'replace-all', { body })).status).toBe(200);

  expect(await dal.projects.list()).toEqual([]);
  const backups = path.join(path.dirname((process.env.PRISMOS_DB ?? '').replace('file:', '')), 'backups');
  const names = existsSync(backups) ? readdirSync(backups) : [];
  expect(names).toEqual([expect.stringMatching(/^before-replace-\d{4}-.*\.db$/)]);
  const copy = createClient({ url: `file:${path.join(backups, names[0] ?? '')}` });
  expect((await copy.execute('SELECT id FROM projects')).rows.map((row) => row['id'])).toEqual(['old']);
  copy.close();
});
