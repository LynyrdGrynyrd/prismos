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

// A closing page cancels its requests: the write queue's last save, sent as the page hides, was
// lost in DB mode (found 2026-12-16).
describe('API DAL keepalive writes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Whether each write fetch was called with keepalive. */
  const sentKeepalive = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method).map(([, init]) => (init as RequestInit).keepalive === true);

  it('keeps saves alive, so a page that closes mid-save still sends them', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();

    await dal.projects.update('p1', STORED);
    await dal.ideas.update('i1', { id: 'i1' } as never);

    expect(sentKeepalive(fetchMock)).toEqual([true, true]);
  });

  it('sends a save plainly while the saves in flight would pass the browser limit, and keeps the next alive once they answer', async () => {
    const answers: ((res: Response) => void)[] = [];
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => answers.push(resolve)));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    const big = (id: string) => ({ ...STORED, id, description: 'x'.repeat(35_000) });

    const first = dal.projects.update('a', big('a'));
    const second = dal.projects.update('b', big('b'));
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers.forEach((resolve) => resolve(answer(200)));
    await Promise.all([first, second]);
    const third = dal.projects.update('c', big('c'));
    await vi.waitFor(() => expect(answers).toHaveLength(3));
    answers[2]?.(answer(200));
    await third;

    expect(sentKeepalive(fetchMock)).toEqual([true, false, true]);
  });

  it("keeps counting a save against the limit until its answer's body has arrived, as the browser does", async () => {
    let finishBody = () => {};
    const slowBody = new ReadableStream<Uint8Array>({
      start(controller) {
        finishBody = () => {
          controller.enqueue(new TextEncoder().encode('{"ok":true}'));
          controller.close();
        };
      },
    });
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(slowBody, { status: 200 })).mockImplementation(async () => answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    const big = (id: string) => ({ ...STORED, id, description: 'x'.repeat(35_000) });

    const first = dal.projects.update('a', big('a'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    await dal.projects.update('b', big('b'));
    finishBody();
    await first;
    await dal.projects.update('c', big('c'));

    expect(sentKeepalive(fetchMock)).toEqual([true, false, true]);
  });

  it('sends a body past the browser limit plainly, since keepalive would refuse it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetchMock);

    await createApiDAL().projects.update('p1', { ...STORED, description: 'x'.repeat(70_000) });

    expect(sentKeepalive(fetchMock)).toEqual([false]);
  });
});
