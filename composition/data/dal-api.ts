/**
 * API-proxy DAL implementation — client-side only.
 *
 * Calls the Next.js API routes under /api/dal/ which wrap dal-server.ts.
 * Use this in DB mode when running in the browser.
 */

import type { DataAccessLayer, TeamRead } from './dal';
import * as z from '@/shared/lib/zod';
import { BASE_VERSION_HEADER, UNREAD_HEADER } from './api/base-version';
import { DalHttpError } from './dal-http-error';
import type { SharedData } from './shared-data';
import { noteUnreadRecords } from './unread-records';
import { PrismProjectSchema, type PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

/** The Fetch standard refuses a keepalive request once the bodies of those in flight pass 64 KiB; this leaves headroom. */
const KEEPALIVE_BUDGET_BYTES = 60_000;
let keepaliveBytesInFlight = 0;

/** What a 409's stored record must carry to be the base of the next save. */
const VersionSchema = z.object({ updatedAt: z.string() });

/** How long a save waits for a network that is gone. */
const OFFLINE_WAIT_MS = 10_000;

/** How long a check in the background waits for an answer. */
const CHECK_TIMEOUT_MS = 20_000;

/** Resolves once the browser is online, or after a while when it stays offline. */
function backOnline(): Promise<void> {
  if (typeof window === 'undefined' || navigator.onLine) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener('online', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, OFFLINE_WAIT_MS);
    window.addEventListener('online', done);
  });
}

/**
 * Throws a DalHttpError on an answer that is not OK. On a 409 it carries the version of the
 * record the server sent back, and the project when it is one, parsed here once.
 *
 * A write goes with keepalive while the bodies in flight fit the browser's limit: a reload or a
 * closed tab cancels the page's other requests, and the project write queue flushes as the page
 * closes. Past the limit it goes as a plain request. One made while the browser is offline has not
 * gone anywhere, so it waits a while for the network instead of failing.
 */
async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const size = typeof init?.body === 'string' ? new TextEncoder().encode(init.body).length : 0;
  if (init?.method) await backOnline();
  const keepalive = size > 0 && keepaliveBytesInFlight + size <= KEEPALIVE_BUDGET_BYTES;
  if (keepalive) keepaliveBytesInFlight += size;
  try {
    const res = await fetch(url, keepalive ? { ...init, keepalive } : init);
    // The browser counts a kept-alive request against its limit until the answer's body has
    // arrived, not just its status, so that body is taken in, from a copy the caller can still
    // read, before the bytes are released. A body cut off after the status leaves the status to tell.
    if (keepalive) await res.clone().arrayBuffer().catch(() => undefined);
    if (!res.ok) {
      const body: unknown = res.status === 409 ? await res.json().catch(() => null) : null;
      const stored = typeof body === 'object' && body !== null && 'current' in body ? body.current : undefined;
      const project = PrismProjectSchema.safeParse(stored);
      const version = VersionSchema.safeParse(stored);
      const what = res.status === 404 ? 'The record was deleted' : `DAL API error ${res.status}`;
      throw new DalHttpError(`${what}: ${url}`, res.status, project.data, version.data?.updatedAt);
    }
    return res;
  } finally {
    if (keepalive) keepaliveBytesInFlight -= size;
  }
}

const isGone = (error: unknown): boolean => error instanceof DalHttpError && error.status === 404;
const isChanged = (error: unknown): boolean => error instanceof DalHttpError && error.status === 409;
/** The request may have been carried out all the same: no answer came, or one from a server or a proxy in trouble. */
const isAnswerLost = (error: unknown): boolean => !(error instanceof DalHttpError) || error.status >= 500;

function jsonRequest(method: 'POST' | 'PATCH' | 'PUT', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

/** List, create, update and delete on a record type's route; `itemUrl` names one record. */
function recordRequests<T>(kind: SharedData, base: string, itemUrl = (id: string) => `${base}/${id}`) {
  return {
    readList: async (init?: RequestInit): Promise<TeamRead<T[]>> => {
      const res = await apiFetch(base, init);
      const value: T[] = await res.json();
      const unread = Number(res.headers.get(UNREAD_HEADER) ?? 0);
      return { value, shown: () => noteUnreadRecords(kind, unread, value.length + unread) };
    },
    create: async (record: T): Promise<T> => (await apiFetch(base, jsonRequest('POST', record))).json(),
    update: async (id: string, record: T): Promise<void> => {
      await apiFetch(itemUrl(id), jsonRequest('PATCH', record));
    },
    delete: async (id: string): Promise<void> => {
      await apiFetch(itemUrl(id), { method: 'DELETE' }).catch((error: unknown) => {
        // Someone else deleted it first: it is gone, as asked.
        if (!isGone(error)) throw error;
      });
    },
  };
}

interface Versioned {
  id: string;
  updatedAt: string;
}

/**
 * Saves that send the `updatedAt` of the stored copy they were made from, so the server refuses one
 * over someone else's change. One record's saves go one at a time: each one's base is the
 * version the one before it stored. `read` gets the stored copy, to see whether a save whose answer
 * was lost went through.
 */
function versionedSaves<T extends Versioned>(read: (id: string) => Promise<T | null>) {
  const versions = new Map<string, string>();
  const saving = new Map<string, Promise<void>>();
  /** Refusals that take along the saves waiting behind them. */
  const stopsFollowers = new WeakSet<Error>();
  /** The version of a save whose answer was lost and that was not stored then: it may still have landed since. */
  const lost = new Map<string, string>();
  /** Notes a stored copy this page read or saved. */
  const note = ({ id, updatedAt }: Versioned): void => {
    versions.set(id, updatedAt);
    lost.delete(id);
  };

  /** Whether the server holds the record as this page just sent it. */
  async function isStored(record: Versioned): Promise<boolean> {
    const stored = await read(record.id).catch(() => null);
    return stored !== null && Date.parse(stored.updatedAt) === Date.parse(record.updatedAt);
  }

  async function send(record: T, url: string, method: 'POST' | 'PATCH' | 'PUT', body: unknown): Promise<void> {
    const version = versions.get(record.id);
    const request = jsonRequest(method, body);
    try {
      await apiFetch(url, version === undefined ? request : { ...request, headers: { ...request.headers, [BASE_VERSION_HEADER]: version } });
      note(record);
    } catch (error) {
      if (isAnswerLost(error)) {
        if (await isStored(record)) return note(record);
        lost.set(record.id, record.updatedAt);
      }
      const stored = error instanceof DalHttpError ? error.currentVersion : undefined;
      const own = lost.get(record.id);
      if (stored !== undefined && own !== undefined && Date.parse(own) === Date.parse(stored)) {
        // Nobody else's: it is this page's save that was given up for lost, and this one replaces it.
        note({ id: record.id, updatedAt: stored });
        return send(record, url, method, body);
      }
      // The project a 409 sends back is shown, so the next save is made from it. Other records are
      // loaded again to be shown, which notes them then.
      if (error instanceof DalHttpError && error.current) note(error.current);
      throw error;
    }
  }

  /**
   * Sends one save of `record` after the ones before it. With `alone` it stores more than the record
   * (a gate decision's review), so whatever waits behind it was made on something the server has only
   * if this save goes through.
   */
  function save(record: T, url: string, method: 'POST' | 'PATCH' | 'PUT' = 'PATCH', body: unknown = record, alone = false): Promise<void> {
    // A save waiting behind one refused as changed or deleted was made from the same older copy, so
    // it is refused with it. After any other failure this one still goes, and carries both changes.
    const previous = (saving.get(record.id) ?? Promise.resolve()).catch((error: unknown) => {
      if (error instanceof Error && stopsFollowers.has(error)) throw error;
    });
    const sent = previous
      .then(() => send(record, url, method, body))
      .catch((error: unknown) => {
        if (error instanceof Error && (alone || isChanged(error) || isGone(error))) stopsFollowers.add(error);
        throw error;
      });
    saving.set(record.id, sent);
    const settled = () => {
      if (saving.get(record.id) === sent) saving.delete(record.id);
    };
    sent.then(settled, settled);
    return sent;
  }

  return { save, note, isStored };
}

/** A record type whose saves are versioned: `read` gets one record without noting its version, `url` names it. */
function versionedRecords<T extends Versioned>(kind: SharedData, base: string, read: (id: string) => Promise<T | null>, url = (id: string) => `${base}/${id}`) {
  const { readList: request, ...requests } = recordRequests<T>(kind, base, url);
  const { save, note, isStored } = versionedSaves<T>(read);
  /** The list, noting nothing yet: neither its versions nor how many records it leaves out. */
  const readList = async (init?: RequestInit): Promise<TeamRead<T[]>> => {
    const { value, shown } = await request(init);
    return {
      value,
      shown: () => {
        shown();
        value.forEach(note);
      },
    };
  };
  return {
    save,
    note,
    readList,
    isStored,
    records: {
      ...requests,
      list: async (): Promise<T[]> => {
        const { value, shown } = await readList();
        shown();
        return value;
      },
      get: async (id: string): Promise<T | null> => {
        const record = await read(id);
        if (record) note(record);
        return record;
      },
      create: async (record: T): Promise<T> => {
        const created = await requests.create(record).catch(async (error: unknown) => {
          if (isAnswerLost(error) && (await isStored(record))) return record;
          throw error;
        });
        note(record);
        return created;
      },
      update: (id: string, record: T): Promise<void> => save(record, url(id)),
    },
  };
}

/** GET /:id, on the routes that have one: null on a 404. */
async function getById<T>(url: string): Promise<T | null> {
  try {
    return await (await apiFetch(url)).json();
  } catch (error) {
    if (isGone(error)) return null;
    throw error;
  }
}

/** The routes without GET /:id: the record is found in the whole list. */
async function findInList<T extends { id: string }>(list: () => Promise<T[]>, id: string): Promise<T | null> {
  return (await list()).find((record) => record.id === id) ?? null;
}

async function listByProject<T>(base: string, projectId: string): Promise<T[]> {
  return (await apiFetch(`${base}?projectId=${encodeURIComponent(projectId)}`)).json();
}

/** The one portfolio. A save names the copy it was made from; one for a portfolio replaced since is refused. */
function portfolioRequests() {
  const url = '/api/dal/portfolio';
  const readList = async (init?: RequestInit): Promise<TeamRead<Portfolio | null>> => {
    const res = await apiFetch(url, init);
    const value: Portfolio | null = await res.json();
    return {
      value,
      shown: () => {
        noteUnreadRecords('portfolio', Number(res.headers.get(UNREAD_HEADER) ?? 0), 1);
        if (value) note(value);
      },
    };
  };
  const { save, note } = versionedSaves<Portfolio>(async (id) => {
    const { value } = await readList();
    return value?.id === id ? value : null;
  });
  const records: DataAccessLayer['portfolio'] = {
    get: async () => {
      const { value, shown } = await readList();
      shown();
      return value;
    },
    upsert: (portfolio) => save(portfolio, url, 'PUT'),
  };
  return { readList, records };
}

/** A record type whose route has no GET /:id. */
const listedRecords = <T extends Versioned>(kind: SharedData, base: string) =>
  versionedRecords<T>(kind, base, async (id) => findInList<T>(async () => (await apiFetch(base)).json(), id));

export function createApiDAL(): DataAccessLayer {
  const projects = versionedRecords<PrismProject>('projects', '/api/dal/projects', (id) => getById(`/api/dal/projects/${id}`));
  const ideas = listedRecords<IdeaModel>('ideas', '/api/dal/ideas');
  const objectives = versionedRecords<Objective>('objectives', '/api/dal/objectives', (id) => getById(`/api/dal/objectives/${id}`));
  const gateReviews = listedRecords<GateReviewRecord>('gateReviews', '/api/dal/gate-reviews');
  const postLaunchReviews = listedRecords<PostLaunchReview>('postLaunchReviews', '/api/dal/post-launch-reviews');
  const scenarios = listedRecords<Scenario>('scenarios', '/api/dal/scenarios');
  // Scorecard ids are URL-encoded; the other routes take the id as it is.
  const scorecardUrl = (id: string) => `/api/dal/scorecards/${encodeURIComponent(id)}`;
  const scorecards = versionedRecords<ScorecardRecord>('scorecards', '/api/dal/scorecards', (id) => getById(scorecardUrl(id)), scorecardUrl);

  const portfolio = portfolioRequests();
  const kinds: Record<SharedData, { readList: (init: RequestInit) => Promise<TeamRead> }> = {
    projects, ideas, portfolio, gateReviews, scenarios, postLaunchReviews, objectives, scorecards,
  };

  return {
    projects: {
      ...projects.records,
      // The new versions are noted by the reload that follows: an edit made meanwhile is still on the copies before them.
      saveTogether: async (writes) => {
        await apiFetch('/api/dal/projects/batch', jsonRequest('POST', writes)).catch(async (error: unknown) => {
          // All or none: when the first is stored, or gone as asked, only the answer was lost.
          const [first] = writes;
          if (!first || !isAnswerLost(error)) throw error;
          const isDone = first.project
            ? await projects.isStored(first.project)
            : (await getById(`/api/dal/projects/${first.id}`).catch(() => undefined)) === null;
          if (!isDone) throw error;
        });
      },
    },
    ideas: ideas.records,
    objectives: objectives.records,

    scorecards: {
      ...scorecards.records,
      listByProject: async (projectId) => listByProject('/api/dal/scorecards', projectId),
    },

    gateReviews: {
      ...gateReviews.records,
      // A decision moves its project, so it is a save of that project.
      record: async (review, project) => {
        await projects.save(project, '/api/dal/gate-reviews', 'POST', { review, project }, true);
        gateReviews.note(review);
      },
      listByProject: async (projectId) => listByProject('/api/dal/gate-reviews', projectId),
    },

    scenarios: scenarios.records,

    postLaunchReviews: {
      ...postLaunchReviews.records,
      listByProject: async (projectId) => listByProject('/api/dal/post-launch-reviews', projectId),
    },

    portfolio: portfolio.records,

    settings: {
      get: async (key) => (await apiFetch(`/api/dal/settings?key=${encodeURIComponent(key)}`)).json(),
      set: async (key, value) => {
        await apiFetch('/api/dal/settings', jsonRequest('PUT', { key, value }));
      },
    },

    replaceAll: async (snapshot) => {
      await apiFetch('/api/dal/replace-all', jsonRequest('POST', snapshot));
    },

    team: {
      versions: async () => (await apiFetch('/api/dal/versions', { signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) })).json(),
      read: (kind) => kinds[kind].readList({ signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) }),
    },
  };
}
