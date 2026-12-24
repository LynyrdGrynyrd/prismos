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

describe('API DAL answers that are not OK', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const everyAnswer = (response: () => Response) => {
    const fetchMock = vi.fn().mockImplementation(async () => response());
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  };

  it('a portfolio that could not be read is an error, never "no portfolio"', async () => {
    everyAnswer(() => answer(500, { error: 'down' }));

    await expect(createApiDAL().portfolio.get()).rejects.toMatchObject({ status: 500 });
  });

  it('a database without a portfolio answers null', async () => {
    everyAnswer(() => answer(200, null));

    expect(await createApiDAL().portfolio.get()).toBeNull();
  });

  it('an update of a deleted record fails as deleted; a delete of one is done already', async () => {
    everyAnswer(() => answer(404, { error: 'Not found' }));
    const dal = createApiDAL();

    await expect(dal.projects.update('p1', STORED)).rejects.toMatchObject({ status: 404, message: expect.stringContaining('deleted') });
    await expect(dal.ideas.update('i1', { id: 'i1' } as never)).rejects.toMatchObject({ status: 404 });
    await expect(dal.ideas.delete('i1')).resolves.toBeUndefined();
    await expect(dal.projects.delete('p1')).resolves.toBeUndefined();
  });
});

describe('API DAL scorecard saves', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('send the version each was made from, one after the other', async () => {
    const scorecard = { id: 'c1', updatedAt: '2026-12-01T00:00:00.000Z' } as never;
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [scorecard])).mockImplementation(async () => answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.scorecards.list();

    await Promise.all([
      dal.scorecards.update('c1', { id: 'c1', updatedAt: '2026-12-14T10:00:00.000Z' } as never),
      dal.scorecards.update('c1', { id: 'c1', updatedAt: '2026-12-14T10:00:05.000Z' } as never),
    ]);

    expect(sentVersions(fetchMock)).toEqual(['2026-12-01T00:00:00.000Z', '2026-12-14T10:00:00.000Z']);
  });
});

describe('API DAL gate decisions', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const review = { id: 'gr-1', projectId: 'p1' } as never;
  const moved = { ...STORED, status: 'killed' as const, updatedAt: '2026-12-14T10:00:00.000Z' };

  it("sends the review and the project in one request, with the project's base version, and bases the next save on it", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [STORED])).mockImplementation(async () => answer(201));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();

    await dal.gateReviews.record(review, moved);
    await dal.projects.update('p1', { ...moved, name: 'Next', updatedAt: '2026-12-14T10:00:05.000Z' });

    const [url, init] = fetchMock.mock.calls[1]! as [string, RequestInit];
    expect(url).toBe('/api/dal/gate-reviews');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ review, project: moved });
    expect((init.headers as Record<string, string>)[BASE_VERSION_HEADER]).toBe(STORED.updatedAt);
    expect(sentVersions(fetchMock)).toEqual([moved.updatedAt]);
  });

  it('a save waiting behind one refused as changed is refused too: it was made from the same older copy', async () => {
    const theirs = { ...STORED, name: 'Theirs', updatedAt: '2026-12-14T09:00:00.000Z' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(answer(200, [STORED]))
      .mockResolvedValueOnce(answer(409, { error: 'changed', current: theirs }))
      .mockImplementation(async () => answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();

    const saves = await Promise.allSettled([
      dal.projects.update('p1', { ...STORED, name: 'Mine' }),
      dal.projects.update('p1', { ...STORED, name: 'Mine too' }),
    ]);
    expect(saves.map((save) => save.status)).toEqual(['rejected', 'rejected']);
    expect(sentVersions(fetchMock)).toHaveLength(1);

    await dal.projects.update('p1', { ...theirs, name: 'On theirs' });
    expect(sentVersions(fetchMock)).toEqual([STORED.updatedAt, theirs.updatedAt]);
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
