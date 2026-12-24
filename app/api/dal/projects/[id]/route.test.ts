// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { call, openRouteDatabase } from '@/app/api/dal/__tests__/route-database';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import type { ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';
import { projects } from '@/db/schema';
import type { PrismProject } from '@/modules/projects/model';

// What an evaluator may save is in __tests__/own-scores.test.ts.
const session = vi.hoisted(() => ({ role: 'director' }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'u1', name: 'U', role: session.role }) }));

import { PATCH } from './route';

const STORED = makeProject({ id: 'p1', updatedAt: '2026-12-01T00:00:00.000Z' });
const base = (updatedAt: string) => ({ [BASE_VERSION_HEADER]: updatedAt });
const patch = (record: PrismProject, headers: Record<string, string> = {}) => call(PATCH, 'PATCH', 'projects/p1', { body: record, headers });

let db: Db;
let dal: ServerDAL;

beforeAll(async () => {
  ({ db, dal } = await openRouteDatabase());
});

beforeEach(async () => {
  session.role = 'director';
  await db.delete(projects);
  await dal.projects.create(STORED);
});

describe('PATCH /api/dal/projects/[id]', () => {
  it('lets a director change anything in the stored copy', async () => {
    const edited: PrismProject = { ...STORED, name: 'Renamed', updatedAt: '2026-12-02T00:00:00.000Z' };
    expect((await patch(edited, base(STORED.updatedAt))).status).toBe(200);
    expect(await dal.projects.get('p1')).toEqual(edited);
  });

  it('refuses a viewer', async () => {
    session.role = 'viewer';
    expect((await patch({ ...STORED, name: 'Renamed' }, base(STORED.updatedAt))).status).toBe(403);
    expect(await dal.projects.get('p1')).toEqual(STORED);
  });

  // D-05: the second of two saves made from the same copy overwrote the first.
  it('answers 409 with the stored record when it changed since the copy the save was made from', async () => {
    const response = await patch({ ...STORED, name: 'Renamed' }, base('2026-11-30T00:00:00.000Z'));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ current: STORED });
    expect(await dal.projects.get('p1')).toEqual(STORED);
  });

  it.each([
    ['no version', {}],
    ['a version that is not a date', base('latest')],
  ])('answers 428 when the save names %s', async (_what, headers) => {
    expect((await patch({ ...STORED, name: 'Renamed' }, headers)).status).toBe(428);
    expect(await dal.projects.get('p1')).toEqual(STORED);
  });

  it('takes one of many saves made from the same copy at once', async () => {
    const saves = Array.from({ length: 8 }, (_, n) =>
      patch({ ...STORED, name: `Save ${n}`, updatedAt: `2026-12-02T00:00:0${n}.000Z` }, base(STORED.updatedAt)),
    );
    const statuses = (await Promise.all(saves)).map((response) => response.status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(7);
    expect((await dal.projects.get('p1'))?.name).toBe(`Save ${statuses.indexOf(200)}`);
  });

  // A project whose record had a date alone reads back with a time.
  it('takes a version written another way as the same instant', async () => {
    expect((await patch({ ...STORED, name: 'Renamed' }, base('2026-12-01'))).status).toBe(200);
  });

  // Two servers on one file hold no lock between them outside the statement itself.
  it('checks the version in the write itself', async () => {
    await expect(dal.projects.update('p1', { ...STORED, name: 'Late' }, '2026-11-30T00:00:00.000Z')).rejects.toMatchObject({ status: 409, current: STORED });
    await expect(dal.projects.update('gone', { ...STORED, id: 'gone' }, STORED.updatedAt)).rejects.toMatchObject({ status: 404 });
    await dal.projects.update('p1', { ...STORED, name: 'In time' }, STORED.updatedAt);
    expect((await dal.projects.get('p1'))?.name).toBe('In time');
  });
});
