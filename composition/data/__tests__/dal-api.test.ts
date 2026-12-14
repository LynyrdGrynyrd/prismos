import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { BASE_VERSION_HEADER } from '@/composition/data/api/base-version';
import { createApiDAL } from '../dal-api';

const STORED = makeProject({ id: 'p1', updatedAt: '2026-12-01T00:00:00.000Z' });

function answer(status: number, body: unknown = { ok: true }): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** The base-version header of each PATCH fetch was called with. */
function sentVersions(fetchMock: ReturnType<typeof vi.fn>): (string | undefined)[] {
  return fetchMock.mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === 'PATCH')
    .map(([, init]) => ((init as RequestInit).headers as Record<string, string>)[BASE_VERSION_HEADER]);
}

describe('API DAL project saves (D-05)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the version it loaded, then the version it saved', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [STORED])).mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();

    await dal.projects.list();
    const first = { ...STORED, name: 'One', updatedAt: '2026-12-14T10:00:00.000Z' };
    await dal.projects.update('p1', first);
    await dal.projects.update('p1', { ...first, name: 'Two', updatedAt: '2026-12-14T10:00:05.000Z' });

    expect(sentVersions(fetchMock)).toEqual([STORED.updatedAt, first.updatedAt]);
  });

  it('sends a save only after the one before it has answered', async () => {
    let answerFirst: (response: Response) => void = () => {};
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer(200, [STORED]))
      .mockReturnValueOnce(new Promise<Response>((resolve) => { answerFirst = resolve; }))
      .mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();

    const first = { ...STORED, name: 'One', updatedAt: '2026-12-14T10:00:00.000Z' };
    const saves = [dal.projects.update('p1', first), dal.projects.update('p1', { ...first, name: 'Two' })];
    await vi.waitFor(() => expect(sentVersions(fetchMock)).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(sentVersions(fetchMock)).toHaveLength(1);

    answerFirst(answer(200));
    await Promise.all(saves);
    expect(sentVersions(fetchMock)).toEqual([STORED.updatedAt, first.updatedAt]);
  });

  it('throws a 409 with the stored record, and bases the next save on it', async () => {
    const theirs = { ...STORED, name: 'Theirs', updatedAt: '2026-12-14T09:00:00.000Z' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer(200, [STORED]))
      .mockResolvedValueOnce(answer(409, { error: 'changed', current: theirs }))
      .mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();

    await expect(dal.projects.update('p1', { ...STORED, name: 'Mine' })).rejects.toMatchObject({ status: 409, current: theirs });
    await dal.projects.update('p1', { ...theirs, name: 'Mine again' });

    expect(sentVersions(fetchMock)).toEqual([STORED.updatedAt, theirs.updatedAt]);
  });

  it('throws the status of a refused save', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer(401, { error: 'Unauthorized' })));

    await expect(createApiDAL().projects.update('p1', STORED)).rejects.toMatchObject({ status: 401 });
  });
});
