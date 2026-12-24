// @vitest-environment node
import { beforeAll, expect, it, vi } from 'vitest';
import type { ServerDAL } from '@/composition/data/dal-server';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { UserRole } from '@/platform/auth/permissions';
import { call, openRouteDatabase } from './route-database';

const session = vi.hoisted(() => ({ user: { userId: 'u1', name: '', role: '' } }));
vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => session.user }));

import { POST } from '@/app/api/dal/ideas/route';

const NOW = '2026-12-24T00:00:00.000Z';
const idea = (id: string, more: Partial<IdeaModel> = {}): IdeaModel => ({
  id, title: 'Clear film', description: 'Thinner', submittedBy: 'Dana Director', submittedAt: NOW, status: 'submitted', createdAt: NOW, updatedAt: NOW, ...more,
});
const reviewed = { status: 'promoted', reviewedBy: 'Dana Director', reviewNotes: 'Approved', reviewedAt: NOW, promotedToProjectId: 'p1' } as const;
const signIn = (name: string, role: UserRole) => {
  session.user = { userId: 'u1', name, role };
};
const submit = (body: IdeaModel) => call(POST, 'POST', 'ideas', { body });

let dal: ServerDAL;
beforeAll(async () => {
  ({ dal } = await openRouteDatabase());
});

it('stores a member\'s idea in their own name, submitted and unreviewed, whatever they send', async () => {
  signIn('Vic Viewer', 'viewer');
  expect((await submit(idea('i1', { ...reviewed, tags: ['film'], score: 7 }))).status).toBe(201);
  expect(await dal.ideas.get('i1')).toEqual(idea('i1', { submittedBy: 'Vic Viewer', tags: ['film'], score: 7 }));
});

it('stores what a director sends, as when they copy a browser\'s ideas', async () => {
  signIn('Dana Director', 'director');
  await submit(idea('i2', { ...reviewed, submittedBy: 'Someone Else' }));
  expect(await dal.ideas.get('i2')).toMatchObject({ submittedBy: 'Someone Else', status: 'promoted', reviewedBy: 'Dana Director' });
});

it('refuses an idea of more than 32 KB', async () => {
  signIn('Vic Viewer', 'viewer');
  expect((await submit(idea('i3', { description: 'x'.repeat(33 * 1024) }))).status).toBe(413);
  expect(await dal.ideas.get('i3')).toBeNull();
});

it('takes 50 ideas a day from a member who may only submit them, and any number from a director', async () => {
  const nth = (n: number, more: Partial<IdeaModel> = {}) => submit(idea(`many-${session.user.role}-${n}`, more));
  session.user = { userId: 'busy', name: 'Bea', role: 'evaluator' };
  for (let n = 0; n < 50; n += 1) expect((await nth(n)).status).toBe(201);
  expect((await nth(50)).status).toBe(429);
  expect(await dal.ideas.get('many-evaluator-50')).toBeNull();

  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 25 * 60 * 60 * 1000 });
  expect((await nth(51)).status).toBe(201);
  vi.useRealTimers();

  session.user = { userId: 'dana', name: 'Dana', role: 'director' };
  for (let n = 0; n <= 50; n += 1) expect((await nth(n)).status).toBe(201);
});
