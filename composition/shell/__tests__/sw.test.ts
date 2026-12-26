import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_GROUPS } from '../nav';

const source = readFileSync(join(__dirname, '..', '..', '..', 'public', 'sw.js'), 'utf8');
const ORIGIN = 'https://prismos.test';
const page = (build: string, body = '') =>
  new Response(`<html data-build="${build}">${body}</html>`, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "script-src 'nonce-abc'" },
  });

class FakeCache {
  entries = new Map<string, Response>();
  key = (request: string | { url: string }, ignoreSearch = false) => {
    const { pathname, search } = new URL(typeof request === 'string' ? request : request.url, ORIGIN);
    return ignoreSearch ? pathname : pathname + search;
  };
  put = async (request: string | { url: string }, response: Response) => void this.entries.set(this.key(request), response);
  match = async (request: string | { url: string }, options?: { ignoreSearch?: boolean }) =>
    this.entries.get(this.key(request, options?.ignoreSearch))?.clone();
}

/** Runs public/sw.js as build `v`, with the caches and the network given. */
function worker(v: string, stores: Map<string, FakeCache>, network: (url: string) => Response | Promise<Response>) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const caches = {
    open: async (name: string) => {
      const cache = stores.get(name) ?? new FakeCache();
      stores.set(name, cache);
      return cache;
    },
    match: async (request: { url: string }, { cacheName, ...options }: { cacheName: string; ignoreSearch?: boolean }) =>
      stores.get(cacheName)?.match(request, options),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const fetch = vi.fn(async (request: string | { url: string }) => network(new URL(typeof request === 'string' ? request : request.url, ORIGIN).pathname));
  const self = {
    location: new URL(`${ORIGIN}/sw.js?v=${v}`),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
    addEventListener: (type: string, listener: (event: unknown) => void) => (listeners[type] = listener),
  };
  new Function('self', 'caches', 'fetch', source)(self, caches, fetch);

  const run = async (type: string, init: object = {}) => {
    const waits: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    listeners[type]!({ ...init, waitUntil: (p: Promise<unknown>) => waits.push(p), respondWith: (p: Promise<Response>) => (answer = p) });
    const response = await answer;
    // A failed save fails an install, but never an answer.
    await (type === 'fetch' ? Promise.allSettled(waits) : Promise.all(waits));
    return response;
  };
  return {
    self,
    install: () => run('install'),
    activate: () => run('activate'),
    get: (path: string, { mode = 'navigate', method = 'GET', origin = ORIGIN } = {}) =>
      run('fetch', { request: { url: `${origin}${path}`, mode, method } }),
  };
}

const offline = () => Promise.reject(new TypeError('Failed to fetch'));

describe('the service worker', () => {
  let stores: Map<string, FakeCache>;
  /** One build: every page names one script, which loads a second one later. */
  const site = (build: string) => (path: string) => {
    if (path.endsWith('.js')) return new Response(path.includes('main') ? 'load("static/chunks/later-1.js")' : 'done');
    return page(build, `<script src="/_next/static/chunks/main-${build}.js"></script>${path}`);
  };
  beforeEach(() => {
    stores = new Map();
  });

  it.each([
    ['an API route', '/api/dal/projects', {}],
    ['the sign-in page', '/sign-in', {}],
    ['a password link', '/reset-password?token=abc', {}],
    ['the account pages', '/auth/mfa-setup', {}],
    ["the router's own requests", '/pipeline', { mode: 'cors' }],
    ['a write', '/dashboard', { method: 'POST' }],
    ['another site', '/_next/static/chunks/x.js', { origin: 'https://elsewhere.test', mode: 'cors' }],
  ])('leaves %s to the browser', async (_what, path, init) => {
    const { get } = worker('b1', stores, site('b1'));
    expect(await get(path, init)).toBeUndefined();
    expect(stores.size).toBe(0);
  });

  it('answers from the network while there is one, so a deploy shows at once', async () => {
    const old = worker('b1', stores, site('b1'));
    await old.install();
    const online = worker('b1', stores, site('b2'));
    expect(await (await online.get('/dashboard'))!.text()).toContain('data-build="b2"');
    // The new build's page is not mixed into the old build's copy.
    expect(await (await stores.get('app-b1')!.match('/dashboard'))!.text()).toContain('data-build="b1"');
  });

  it('answers with the saved page, its CSP and its files when the network is gone', async () => {
    await worker('b1', stores, site('b1')).install();
    const { get } = worker('b1', stores, offline);
    const response = (await get('/scenarios?x=1'))!;
    expect(await response.text()).toContain('/scenarios');
    expect(response.headers.get('Content-Security-Policy')).toBe("script-src 'nonce-abc'");
    for (const file of ['main-b1', 'later-1']) {
      expect((await get(`/_next/static/chunks/${file}.js?dpl=1`, { mode: 'no-cors' }))!.ok).toBe(true);
    }
  });

  const failing = () => new Response('<h1>503 Service Unavailable</h1>', { status: 503 });

  it('answers with the saved page when the server fails, and with the failure when it has none', async () => {
    await worker('b1', stores, site('b1')).install();
    const { get } = worker('b1', stores, failing);
    expect(await (await get('/dashboard'))!.text()).toContain('data-build="b1"');
    expect((await get('/methodology/npvi'))!.status).toBe(503);
  });

  it('answers with the saved page when the network does not answer in time, and waits when it has none', async () => {
    await worker('b1', stores, site('b1')).install();
    vi.useFakeTimers();
    try {
      let answer = (_response: Response) => {};
      const { get } = worker('b1', stores, () => new Promise<Response>((resolve) => (answer = resolve)));
      let shown: string | undefined;
      const visit = get('/dashboard').then(async (response) => (shown = await response!.text()));
      await vi.advanceTimersByTimeAsync(3_000);
      expect(shown).toBeUndefined();
      await vi.advanceTimersByTimeAsync(2_000);
      answer(page('b2'));
      await visit;
      expect(shown).toContain('data-build="b1"');

      const unsaved = get('/methodology/npvi');
      await vi.advanceTimersByTimeAsync(20_000);
      answer(page('b1', 'late'));
      expect(await (await unsaved)!.text()).toContain('late');
    } finally {
      vi.useRealTimers();
    }
  });

  it('saves every screen the sidebar opens', async () => {
    await worker('b1', stores, site('b1')).install();
    const { get } = worker('b1', stores, offline);
    for (const { href } of NAV_GROUPS.flatMap((group) => group.items)) expect((await get(href))!.status, href).toBe(200);
  });

  it('opens any project from one saved page, under that project’s id', async () => {
    await worker('b1', stores, site('b1')).install();
    const { get } = worker('b1', stores, offline);
    const text = await (await get('/pipeline/3f2a-77/prism'))!.text();
    expect(text).toContain('/pipeline/3f2a-77/prism');
    expect(text).not.toContain('offline-project');
  });

  it('writes no address into a saved page that is not a plain id', async () => {
    await worker('b1', stores, site('b1')).install();
    const { get } = worker('b1', stores, offline);
    const response = (await get('/pipeline/%22%3E%3Cscript%3E'))!;
    expect(response.status).toBe(503);
    expect(await response.text()).toContain('You are offline');
  });

  it('says so when it has no copy of the page', async () => {
    const response = (await worker('b1', stores, offline).get('/methodology/npvi'))!;
    expect(response.status).toBe(503);
    expect(await response.text()).toContain('This page is not saved in this browser.');
  });

  it('saves a method page as it is visited', async () => {
    await worker('b1', stores, site('b1')).get('/methodology/npvi');
    expect((await worker('b1', stores, offline).get('/methodology/npvi'))!.status).toBe(200);
  });

  it('does not save a page with a query as the plain one: the server drew its filters in', async () => {
    const { get } = worker('b1', stores, site('b1'));
    await get('/pipeline?stage=development');
    expect(stores.get('app-b1')?.entries.size ?? 0).toBe(0);
  });

  it('does not install from a site that has moved to another build', async () => {
    const { install, self } = worker('b1', stores, site('b2'));
    await expect(install()).rejects.toThrow('is not a page of build b1');
    expect(self.skipWaiting).not.toHaveBeenCalled();
  });

  it('replaces the last build’s copy', async () => {
    await worker('b1', stores, site('b1')).install();
    const next = worker('b2', stores, site('b2'));
    await next.install();
    await next.activate();
    expect([...stores.keys()]).toEqual(['app-b2']);
    expect(next.self.clients.claim).toHaveBeenCalled();
  });

  it('keeps answering when storage is blocked', async () => {
    const { get } = worker('b1', stores, site('b1'));
    stores.get = () => {
      throw new Error('storage is blocked');
    };
    expect((await get('/dashboard'))!.ok).toBe(true);
    expect((await get('/_next/static/chunks/main-b1.js', { mode: 'no-cors' }))!.ok).toBe(true);
  });
});
