import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { BASE_VERSION_HEADER, READ_VERSIONS_HEADER, UNREAD_HEADER } from '@/composition/data/api/base-version';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import { createApiDAL } from '../dal-api';
import { emptySnapshot, ReplaceAllSnapshotSchema } from '../replace-all-snapshot';
import { getUnreadRecords } from '../unread-records';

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

describe('API DAL project saves', () => {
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

  it("a sign-off on the decision just recorded names the review's version, and so does the next", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [STORED])).mockImplementation(async () => answer(201));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();
    const at = (updatedAt: string) => ({ id: 'gr-1', projectId: 'p1', updatedAt }) as never;

    await dal.gateReviews.record(at('2026-12-14T10:00:00.000Z'), moved);
    await dal.gateReviews.update('gr-1', at('2026-12-14T11:00:00.000Z'));
    await dal.gateReviews.update('gr-1', at('2026-12-14T12:00:00.000Z'));

    expect(sentVersions(fetchMock)).toEqual(['2026-12-14T10:00:00.000Z', '2026-12-14T11:00:00.000Z']);
  });

  it('whatever waits behind a decision that was not stored is refused with it: it holds the stage the decision moved', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [STORED])).mockImplementation(async () => answer(500));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.projects.list();

    const saves = await Promise.allSettled([
      dal.gateReviews.record(review, moved),
      dal.projects.update('p1', { ...moved, name: 'Next', updatedAt: '2026-12-14T10:00:05.000Z' }),
      dal.projects.update('p1', { ...moved, name: 'Then', updatedAt: '2026-12-14T10:00:06.000Z' }),
    ]);

    expect(saves.map((save) => save.status)).toEqual(['rejected', 'rejected', 'rejected']);
    expect(sentVersions(fetchMock)).toEqual([]);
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

describe('API DAL saveTogether whose answer is lost', () => {
  afterEach(() => void vi.unstubAllGlobals());

  /** The batch gets no answer; looking a project up afterwards gets `lookUp`. */
  const withLookUp = (lookUp: () => Response) => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/batch')) throw new TypeError('Failed to fetch');
      return lookUp();
    }));
    return createApiDAL().projects;
  };
  const removal = [{ id: 'p1', base: STORED.updatedAt, project: null }];
  const change = [{ id: 'p1', base: STORED.updatedAt, project: { ...STORED, updatedAt: '2026-12-14T10:00:00.000Z' } }];

  it('counts as done once the first project is stored, or gone, as asked', async () => {
    await expect(withLookUp(() => answer(404)).saveTogether(removal)).resolves.toBeUndefined();
    await expect(withLookUp(() => answer(200, change[0]!.project)).saveTogether(change)).resolves.toBeUndefined();
  });

  it('fails while the project is as it was, or cannot be looked up', async () => {
    await expect(withLookUp(() => answer(200, STORED)).saveTogether(removal)).rejects.toThrow('Failed to fetch');
    await expect(withLookUp(() => answer(500)).saveTogether(removal)).rejects.toThrow('Failed to fetch');
    await expect(withLookUp(() => answer(200, STORED)).saveTogether(change)).rejects.toThrow('Failed to fetch');
  });
});

it('a replace sends the versions its copy for Undo was read at, and none when it was given none', async () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => answer(200));
  vi.stubGlobal('fetch', fetchMock);
  onTestFinished(() => void vi.unstubAllGlobals());
  const snapshot = ReplaceAllSnapshotSchema.parse(emptySnapshot(DEFAULT_PORTFOLIO_SETTINGS));

  await createApiDAL().replaceAll(snapshot, undefined, '{"projects":"1 1"}');
  await createApiDAL().replaceAll(snapshot);

  expect(fetchMock.mock.calls.map(([, init]) => new Headers(init.headers).get(READ_VERSIONS_HEADER))).toEqual(['{"projects":"1 1"}', null]);
});

// The answer to a save was lost after the server had stored it: "could not be saved", and the next
// try said that someone else had changed it.
describe('API DAL saves whose answer is lost', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** A server that holds one project and checks versions; `lose` drops the answer to the next save, stored or not. */
  function server() {
    const state = { stored: STORED, lose: null as null | 'stored' | 'not stored' | 'stored later', created: [] as string[] };
    const later: (() => void)[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit): Promise<Response> => {
      if (init?.method === undefined) return answer(200, _url.endsWith('/projects') ? [state.stored] : state.stored);
      const sent = JSON.parse(init.body as string);
      const base = (init.headers as Record<string, string>)[BASE_VERSION_HEADER];
      if (init.method === 'PATCH' && base !== state.stored.updatedAt) return answer(409, { error: 'changed', current: state.stored });
      const store = () => { state.stored = sent; };
      const lost = state.lose;
      state.lose = null;
      if (lost === 'stored later') later.push(store);
      else if (lost !== 'not stored') store();
      if (lost) throw new TypeError('Failed to fetch');
      return answer(200, sent);
    });
    vi.stubGlobal('fetch', fetchMock);
    return { state, fetchMock, land: () => later.splice(0).forEach((store) => store()) };
  }
  const edit = (name: string, second: number) => ({ ...STORED, name, updatedAt: `2026-12-14T10:00:0${second}.000Z` });

  it('are saved when the server holds them', async () => {
    const { state } = server();
    const dal = createApiDAL();
    await dal.projects.list();
    state.lose = 'stored';

    await expect(dal.projects.update('p1', edit('One', 1))).resolves.toBeUndefined();
    await expect(dal.projects.update('p1', edit('Two', 2))).resolves.toBeUndefined();
    expect(state.stored.name).toBe('Two');

    state.lose = 'stored';
    await expect(dal.projects.create(edit('New', 3))).resolves.toMatchObject({ name: 'New' });
  });

  it('are refused when it does not, and the next one goes', async () => {
    const { state } = server();
    const dal = createApiDAL();
    await dal.projects.list();
    state.lose = 'not stored';

    await expect(dal.projects.update('p1', edit('One', 1))).rejects.toThrow('Failed to fetch');
    expect(state.stored).toBe(STORED);
    await dal.projects.update('p1', edit('Two', 2));
    expect(state.stored.name).toBe('Two');
  });

  it('that land after they were given up for lost are no change of someone else', async () => {
    const { state, land } = server();
    const dal = createApiDAL();
    await dal.projects.list();
    state.lose = 'stored later';
    await expect(dal.projects.update('p1', edit('One', 1))).rejects.toThrow('Failed to fetch');
    land();
    expect(state.stored.name).toBe('One');

    await expect(dal.projects.update('p1', edit('Two', 2))).resolves.toBeUndefined();
    expect(state.stored.name).toBe('Two');

    // Someone else's is still one.
    state.stored = edit('Theirs', 5);
    await expect(dal.projects.update('p1', edit('Three', 6))).rejects.toMatchObject({ status: 409, current: { name: 'Theirs' } });
  });
});

describe('API DAL saves of ideas, objectives and the portfolio', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const T1 = '2026-12-01T00:00:00.000Z';
  const T2 = '2026-12-02T00:00:00.000Z';

  it.each(['ideas', 'objectives'] as const)('%s: send the version they were made from', async (kind) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [{ id: 'r1', updatedAt: T1 }])).mockImplementation(async () => answer(200));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal[kind].list();
    await dal[kind].update('r1', { id: 'r1', updatedAt: T2 } as never);
    expect(sentVersions(fetchMock)).toEqual([T1]);
  });

  it('a refused one is refused again until the stored copy has been read', async () => {
    const changed = () => answer(409, { error: 'changed', current: { id: 'r1', updatedAt: T2 } });
    const fetchMock = vi.fn().mockResolvedValueOnce(answer(200, [{ id: 'r1', updatedAt: T1 }])).mockImplementation(async () => changed());
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    await dal.ideas.list();
    for (let i = 0; i < 2; i++) await expect(dal.ideas.update('r1', { id: 'r1', updatedAt: T2 } as never)).rejects.toMatchObject({ status: 409 });
    expect(sentVersions(fetchMock)).toEqual([T1, T1]);
  });

  it('the portfolio sends its own, and none when there was none to read', async () => {
    const fetchMock = vi.fn().mockImplementation(async () => answer(200, null));
    vi.stubGlobal('fetch', fetchMock);
    const dal = createApiDAL();
    const versions = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT').map(([, init]) => init.headers[BASE_VERSION_HEADER]);
    await dal.portfolio.get();
    await dal.portfolio.upsert({ id: 'mine', updatedAt: T1 } as never);
    await dal.portfolio.upsert({ id: 'mine', updatedAt: T2 } as never);
    expect(versions()).toEqual([undefined, T1]);
  });
});

describe('API DAL lists that leave records out', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('are noted, by kind, until a list is whole again', async () => {
    const short = new Response('[]', { status: 200, headers: { [UNREAD_HEADER]: '2' } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(short).mockImplementation(async () => answer(200, [])));
    const dal = createApiDAL();

    await dal.projects.list();
    expect(getUnreadRecords()).toEqual([{ kind: 'projects', unread: 2, total: 2 }]);
    await dal.ideas.list();
    expect(getUnreadRecords()).toHaveLength(1);
    await dal.projects.list();
    expect(getUnreadRecords()).toEqual([]);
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

it('holds a save while the browser is offline, sends it once the network is back, and gives up after a while', async () => {
  vi.useFakeTimers();
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  onTestFinished(() => {
    onLine.mockRestore();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const fetchMock = vi.fn().mockImplementation(async () => answer(200, { ok: true }));
  vi.stubGlobal('fetch', fetchMock);

  const dal = createApiDAL();
  const saved = dal.gateReviews.delete('g1');
  await vi.advanceTimersByTimeAsync(3_000);
  expect(fetchMock).not.toHaveBeenCalled();
  onLine.mockReturnValue(true);
  window.dispatchEvent(new Event('online'));
  await saved;
  expect(fetchMock).toHaveBeenCalledOnce();

  onLine.mockReturnValue(false);
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  const lost = expect(dal.gateReviews.delete('g2')).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(10_000);
  await lost;
});
