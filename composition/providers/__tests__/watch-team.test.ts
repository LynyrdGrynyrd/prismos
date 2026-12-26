import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));

import { createApiDAL } from '@/composition/data/dal-api';
import { BASE_VERSION_HEADER, UNREAD_HEADER } from '@/composition/data/api/base-version';
import { getUnreadRecords } from '@/composition/data/unread-records';
import { DEMO_PORTFOLIO, DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import { showTeamChanges, watchTeam } from '../watch-team';

const T1 = '2026-12-01T00:00:00.000Z';
const T2 = '2026-12-02T00:00:00.000Z';
type Row = { id: string; updatedAt: string } & Record<string, unknown>;
const URLS = { projects: 'projects', ideas: 'ideas', gateReviews: 'gate-reviews', scenarios: 'scenarios', postLaunchReviews: 'post-launch-reviews', objectives: 'objectives', scorecards: 'scorecards' } as const;

function server() {
  const kinds: Record<keyof typeof URLS, Row[]> = { projects: [], ideas: [], gateReviews: [], scenarios: [], postLaunchReviews: [], objectives: [], scorecards: [] };
  const s = {
    kinds, portfolio: { ...DEMO_PORTFOLIO, updatedAt: T1 } as unknown as Row,
    role: 'director', unread: 0, asked: [] as string[], bases: [] as (string | undefined)[],
    /** What each path waits for before it answers; the body is made when it is asked. */
    hold: new Map<string, Promise<void>>(), fail: new Map<string, number>(),
  };
  const version = (rows: Row[], extra = 0) => `${rows.length + extra} ${rows.reduce((n, r) => n + Date.parse(r.updatedAt), 0)}`;
  const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const [, name = '', id] = /^\/api\/dal\/([^/?]+)\/?([^?]*)/.exec(url) ?? [];
    const method = init?.method ?? 'GET';
    s.asked.push(`${method} ${name}`);
    const answer = (() => {
      const failure = s.fail.get(name);
      if (failure === 0) throw new TypeError('Failed to fetch');
      if (failure) return json({}, failure);
      if (name === 'versions') return json({
        viewer: { id: 'u1', name: 'Bob', role: s.role },
        versions: { ...Object.fromEntries(Object.entries(kinds).map(([kind, rows]) => [kind, version(rows, kind === 'projects' ? s.unread : 0)])), portfolio: version([s.portfolio]) },
      });
      if (name === 'portfolio') {
        if (method === 'PUT') { s.portfolio = JSON.parse(String(init!.body)); return json({ ok: true }); }
        return json(s.portfolio, 200, { [UNREAD_HEADER]: '0' });
      }
      const kind = (Object.keys(URLS) as (keyof typeof URLS)[]).find((k) => URLS[k] === name)!;
      if (method === 'GET') return json(id ? kinds[kind].find((r) => r.id === id) : kinds[kind], 200, { [UNREAD_HEADER]: String(kind === 'projects' ? s.unread : 0) });
      const sent = init?.body ? (JSON.parse(String(init.body)) as Row) : null;
      if (method === 'POST') { kinds[kind].push(sent!); return json(sent, 201); }
      const base = (init?.headers as Record<string, string>)?.[BASE_VERSION_HEADER];
      const stored = kinds[kind].find((r) => r.id === id);
      if (!stored) return json({}, 404);
      if (method === 'DELETE') { kinds[kind] = kinds[kind].filter((r) => r !== stored); return json({ ok: true }); }
      s.bases.push(base);
      if (base !== stored.updatedAt) return json({ current: stored }, 409);
      kinds[kind] = kinds[kind].map((r) => (r === stored ? sent! : r));
      return json({ ok: true });
    })();
    await s.hold.get(name);
    return answer;
  });
  return s;
}
const gate = () => { let open = () => {}; const until = new Promise<void>((resolve) => { open = resolve; }); return { until, open: () => open() }; };
const state = () => useStore.getState();
const project = (id = 'p1') => state().prismProjects.find((p) => p.id === id);
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

let s: ReturnType<typeof server>;
const idea = { id: 'i1', title: 'Film', description: 'x', submittedBy: 'Lee', submittedAt: T1, status: 'submitted', createdAt: T1, updatedAt: T1 };
const theirs = (patch: object, updatedAt = T2, id = 'p1') => { s.kinds.projects = s.kinds.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt } : p)); };

beforeEach(async () => {
  resetPrismProjectWriteQueueForTests();
  s = server();
  s.kinds.projects = [makeProject({ id: 'p1', updatedAt: T1, sponsor: 'Old', lead: 'Old' })] as unknown as Row[];
  s.kinds.ideas = [idea];
  setDAL(createApiDAL());
  useStore.setState({ loadFailures: [], viewer: { id: 'u1', name: 'Bob' }, viewerRole: 'director' });
  await reloadSharedData();
  s.asked = [];
  vi.spyOn(toast, 'error'); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('showTeamChanges', () => {
  it('shows a change, derived, and the next save is made from it', async () => {
    theirs({ sponsor: 'Theirs', financials: { ...(s.kinds.projects[0] as never as { financials: object }).financials, pv: 1 } });
    await showTeamChanges();
    expect(project()!.sponsor).toBe('Theirs');
    expect(project()!.financials.pv).not.toBe(1);
    expect(s.asked).toEqual(['GET versions', 'GET projects', 'GET scenarios']);
    state().updatePrismProject('p1', { sponsor: 'Mine' });
    await flushQueuedPrismProjectWrites();
    expect(s.bases).toEqual([T2]);
  });

  it('an edit made while the list is on its way stays, and its save names the copy it was made from', async () => {
    theirs({ sponsor: 'Theirs' });
    const list = gate(); s.hold.set('projects', list.until);
    const check = showTeamChanges(); await settle();
    state().updatePrismProject('p1', { sponsor: 'Mine' });
    list.open(); await check;
    expect(project()!.sponsor).toBe('Mine');
    s.hold.clear();
    await flushQueuedPrismProjectWrites();
    expect(s.bases).toEqual([T1]);
    expect(s.kinds.projects[0]!['sponsor']).toBe('Theirs');
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('the same for an idea', async () => {
    s.kinds.ideas = [{ ...idea, title: 'Theirs', updatedAt: T2 }];
    const list = gate(); s.hold.set('ideas', list.until);
    const check = showTeamChanges(); await settle();
    const saving = state().updatePrismIdea('i1', { title: 'Mine' });
    list.open(); await check; s.hold.clear();
    expect(await saving).toBe(false);
    expect(s.bases).toEqual([T1]);
    expect(s.kinds.ideas[0]!['title']).toBe('Theirs');
  });

  it('a save begun and finished during the read is not taken back', async () => {
    theirs({ sponsor: 'Theirs' }, T2);
    s.kinds.ideas = [{ ...idea, updatedAt: T1 }];
    const list = gate(); s.hold.set('projects', list.until);
    s.kinds.ideas = [{ ...idea, title: 'Other', id: 'i2', updatedAt: T1 }, idea];
    const check = showTeamChanges(); await settle();
    expect(await state().updatePrismIdea('i1', { title: 'Mine' })).toBe(true);
    list.open(); await check;
    expect(state().prismIdeas.find((i) => i.id === 'i1')!.title).toBe('Mine');
    expect(project()!.sponsor).toBe('Old');
  });

  it('a project added during the read is listed once', async () => {
    s.kinds.ideas = [{ ...idea, updatedAt: T2 }];
    const list = gate(); s.hold.set('ideas', list.until);
    const check = showTeamChanges(); await settle();
    expect(await state().addPrismProject(makeProject({ id: 'new', updatedAt: T2 }))).toBe(true);
    list.open(); await check; s.hold.clear();
    await showTeamChanges();
    expect(state().prismProjects.map((p) => p.id)).toEqual(['p1', 'new']);
  });

  it('a project whose create has no answer when the list arrives is listed once', async () => {
    s.kinds.ideas = [{ ...idea, updatedAt: T2 }]; theirs({ sponsor: 'Theirs' });
    const [versions, create] = [gate(), gate()]; s.hold.set('versions', versions.until);
    const check = showTeamChanges(); await settle();
    s.hold.set('projects', create.until);
    const adding = state().addPrismProject(makeProject({ id: 'new', updatedAt: T2 })); await settle();
    s.hold.delete('projects');
    versions.open(); await check;
    create.open(); expect(await adding).toBe(true);
    expect(state().prismProjects.map((p) => p.id)).toEqual(['p1', 'new']);
  });

  it.each([['versions', 500], ['versions', 401], ['versions', 0], ['projects', 500], ['projects', 0]])('%s answering %i changes nothing', async (path, status) => {
    theirs({ sponsor: 'Theirs' }); s.unread = 1;
    s.fail.set(path, status);
    const before = state();
    await expect(showTeamChanges()).rejects.toThrow();
    expect(state()).toBe(before);
    expect(state().loadFailures).toEqual([]);
    expect(getUnreadRecords()).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
    s.fail.clear(); s.unread = 0;
    state().updatePrismProject('p1', { sponsor: 'Mine' });
    await flushQueuedPrismProjectWrites();
    expect(s.bases).toEqual([T1]);
  });

  it('half done: no request; begun during the read: nothing taken in', async () => {
    theirs({ sponsor: 'Theirs' });
    document.body.innerHTML = '<div role="dialog"></div>';
    await showTeamChanges();
    expect(s.asked).toEqual([]);
    document.body.innerHTML = '';
    const list = gate(); s.hold.set('projects', list.until);
    const check = showTeamChanges(); await settle();
    document.body.innerHTML = '<form data-editing="true"></form>';
    list.open(); await check; s.hold.clear();
    expect(project()!.sponsor).toBe('Old');
    state().updatePrismProject('p1', { sponsor: 'Mine' }); await flushQueuedPrismProjectWrites();
    expect(s.bases).toEqual([T1]);
  });

  it('a queued edit, or a save on its way: no request', async () => {
    state().updatePrismProject('p1', { sponsor: 'Mine' });
    await showTeamChanges();
    expect(s.asked).toEqual([]);
    const patch = gate(); s.hold.set('projects', patch.until);
    const saving = flushQueuedPrismProjectWrites(); await settle();
    await showTeamChanges();
    expect(s.asked).toEqual(['PATCH projects']);
    patch.open(); await saving;
  });

  it('nothing changed, or only by this page: one small request and the same store', async () => {
    await showTeamChanges();
    state().updatePrismProject('p1', { sponsor: 'Mine' }); await flushQueuedPrismProjectWrites();
    s.asked = []; const before = state();
    await showTeamChanges();
    expect(s.asked).toEqual(['GET versions']);
    expect(state()).toBe(before);
  });

  it('a colleague whose clock runs behind', async () => {
    theirs({ sponsor: 'Theirs' }, '2026-11-30T00:00:00.000Z');
    await showTeamChanges();
    expect(project()!.sponsor).toBe('Theirs');
  });

  it('an unreadable record: one read, then none until something moves', async () => {
    s.unread = 1; await showTeamChanges();
    expect(getUnreadRecords()).toHaveLength(1);
    s.asked = []; await showTeamChanges();
    expect(s.asked).toEqual(['GET versions']);
    theirs({ sponsor: 'Theirs' }); await showTeamChanges();
    expect(project()!.sponsor).toBe('Theirs');
  });

  it('a deleted project leaves its scenarios; a new role reaches the store', async () => {
    s.kinds.projects.push(makeProject({ id: 'p2', updatedAt: T1 }) as unknown as Row);
    s.kinds.scenarios = [{ id: 's1', name: 'A', includedProjectIds: ['p1', 'p2'], createdAt: T1, updatedAt: T1 }];
    await showTeamChanges();
    s.kinds.projects = s.kinds.projects.filter((p) => p.id !== 'p2');
    s.kinds.scenarios = [{ ...s.kinds.scenarios[0]!, includedProjectIds: ['p1'] }];
    s.role = 'viewer';
    await showTeamChanges();
    expect(state().scenarios[0]!.includedProjectIds).toEqual(['p1']);
    expect(state().viewerRole).toBe('viewer');
  });
});

describe('what a take-in carries along', () => {
  it('a new Ps model reaches every project shown', async () => {
    const evaluation = { ...DEMO_PROJECTS.find(({ prismEvaluations }) => prismEvaluations.length > 0)!.prismEvaluations[0]! };
    s.kinds.projects = [makeProject({ id: 'p1', updatedAt: T1, prismEvaluations: [{ ...evaluation, projectId: 'p1' }] })] as unknown as Row[];
    await reloadSharedData();
    expect(project()!.prismEvaluations[0]!.calculations.psModel).toBe('lookup');
    s.portfolio = { ...s.portfolio, settings: { ...(s.portfolio['settings'] as object), psModel: { type: 'linear', linear: { slope: 1.2255, intercept: -22.56 } } }, updatedAt: T2 };
    await showTeamChanges();
    expect(project()!.prismEvaluations[0]!.calculations.psModel).toBe('linear');
  });

  it('another account on the same browser', async () => {
    useStore.setState({ viewer: { id: 'someone-else', name: 'Ann' } });
    await showTeamChanges();
    expect(state().viewer).toEqual({ id: 'u1', name: 'Bob' });
  });

  it('waits for a load on its way: no request', async () => {
    const list = gate(); s.hold.set('projects', list.until);
    const loading = reloadSharedData(['projects']); await settle();
    s.asked = [];
    await showTeamChanges();
    expect(s.asked).toEqual([]);
    list.open(); await loading;
  });
});

describe('watchTeam', () => {
  it('rests while offline, asks at once when the network is back, and never waits longer than 10 minutes', async () => {
    vi.useFakeTimers();
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const count = () => s.asked.filter((a) => a === 'GET versions').length;
    const stop = watchTeam();
    await vi.advanceTimersByTimeAsync(300_000); expect(count()).toBe(0);
    online.mockReturnValue(true); s.fail.set('versions', 500);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0); expect(count()).toBe(1);
    await vi.advanceTimersByTimeAsync(6 * 3_600_000);
    const asked = count();
    await vi.advanceTimersByTimeAsync(600_000); expect(count()).toBe(asked + 1);
    stop();
  });

  it('30 s, doubling while it fails, resting while hidden', async () => {
    vi.useFakeTimers();
    let visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility as DocumentVisibilityState);
    const stop = watchTeam();
    const count = () => s.asked.filter((a) => a === 'GET versions').length;
    await vi.advanceTimersByTimeAsync(29_000); expect(count()).toBe(0);
    await vi.advanceTimersByTimeAsync(1_000); expect(count()).toBe(1);
    s.fail.set('versions', 500);
    await vi.advanceTimersByTimeAsync(30_000); expect(count()).toBe(2);
    await vi.advanceTimersByTimeAsync(59_000); expect(count()).toBe(2);
    await vi.advanceTimersByTimeAsync(1_000); expect(count()).toBe(3);
    s.fail.clear(); visibility = 'hidden';
    await vi.advanceTimersByTimeAsync(3_600_000); expect(count()).toBe(3);
    visibility = 'visible'; document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0); expect(count()).toBe(4);
    await vi.advanceTimersByTimeAsync(30_000); expect(count()).toBe(5);
    stop(); await vi.advanceTimersByTimeAsync(600_000); expect(count()).toBe(5);
    expect(toast.error).not.toHaveBeenCalled();
  });

  describe('signed out since the page opened', () => {
    const location = Object.getOwnPropertyDescriptor(window, 'location')!;
    const replace = vi.fn();
    let stop = () => {};
    beforeEach(() => {
      vi.useFakeTimers();
      replace.mockReset();
      Object.defineProperty(window, 'location', { configurable: true, value: { replace, pathname: '/pipeline/p1', origin: 'http://localhost' } });
      stop = watchTeam();
    });
    afterEach(() => { stop(); Object.defineProperty(window, 'location', location); });

    it.each(['versions', 'projects'])('leaves the portfolio for the sign-in page: %s answers 401', async (path) => {
      theirs({ sponsor: 'Theirs' });
      s.fail.set(path, 401);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(replace.mock.calls.map(String)).toEqual(['http://localhost/sign-in?callbackUrl=%2Fpipeline%2Fp1']);
      // The browser asked about unsaved text and the user stayed: asked again, ever later.
      await vi.advanceTimersByTimeAsync(59_000); expect(replace).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_000); expect(replace).toHaveBeenCalledTimes(2);
    });

    it('stays while something is half done, begun during the check too, and leaves once it is not', async () => {
      s.fail.set('versions', 401);
      document.body.innerHTML = '<form data-editing="true"></form>';
      await vi.advanceTimersByTimeAsync(30_000);
      expect(replace).not.toHaveBeenCalled();

      document.body.innerHTML = '';
      const versions = gate(); s.hold.set('versions', versions.until);
      await vi.advanceTimersByTimeAsync(30_000);
      document.body.innerHTML = '<div role="dialog"></div>';
      versions.open(); await vi.advanceTimersByTimeAsync(0);
      expect(replace).not.toHaveBeenCalled();

      document.body.innerHTML = '';
      await vi.advanceTimersByTimeAsync(60_000);
      expect(replace).toHaveBeenCalledTimes(1);
    });

    it.each([403, 500, 0])('stays when the answer is %i', async (status) => {
      s.fail.set('versions', status);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(replace).not.toHaveBeenCalled();
    });
  });
});
