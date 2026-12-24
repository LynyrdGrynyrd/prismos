/**
 * API-proxy DAL implementation — client-side only.
 *
 * Calls the Next.js API routes under /api/dal/ which wrap dal-server.ts.
 * Use this in DB mode when running in the browser.
 */

import type { DataAccessLayer } from './dal';
import { BASE_VERSION_HEADER } from './api/base-version';
import { DalHttpError } from './dal-http-error';
import { PrismProjectSchema, type PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';

/** The Fetch standard refuses a keepalive request once the bodies of those in flight pass 64 KiB; this leaves headroom. */
const KEEPALIVE_BUDGET_BYTES = 60_000;
let keepaliveBytesInFlight = 0;

/**
 * Throws a DalHttpError on an answer that is not OK. On a 409 it carries the stored project the
 * server sent back, parsed here once, for the project write queue.
 *
 * A write goes with keepalive while the bodies in flight fit the browser's limit: a reload or a
 * closed tab cancels the page's other requests, and the project write queue flushes as the page
 * closes. Past the limit it goes as a plain request.
 */
async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const size = typeof init?.body === 'string' ? new TextEncoder().encode(init.body).length : 0;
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
      const current = typeof body === 'object' && body !== null && 'current' in body ? PrismProjectSchema.safeParse(body.current) : undefined;
      const what = res.status === 404 ? 'The record was deleted' : `DAL API error ${res.status}`;
      throw new DalHttpError(`${what}: ${url}`, res.status, current?.success ? current.data : undefined);
    }
    return res;
  } finally {
    if (keepalive) keepaliveBytesInFlight -= size;
  }
}

const isGone = (error: unknown): boolean => error instanceof DalHttpError && error.status === 404;

function jsonRequest(method: 'POST' | 'PATCH' | 'PUT', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

/** List, create, update and delete on a record type's route; `itemUrl` names one record. */
function recordRequests<T>(base: string, itemUrl = (id: string) => `${base}/${id}`) {
  return {
    list: async (): Promise<T[]> => (await apiFetch(base)).json(),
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

/**
 * Saves that send the `updatedAt` of the stored copy they were made from, so the server refuses one
 * over someone else's change (D-05). One record's saves go one at a time: each one's base is the
 * version the one before it stored.
 */
function versionedSaves<T extends { id: string; updatedAt: string }>() {
  const versions = new Map<string, string>();
  const saving = new Map<string, Promise<void>>();
  /** Notes a stored copy this page read or saved. */
  const note = ({ id, updatedAt }: T): void => {
    versions.set(id, updatedAt);
  };

  /** Sends one save of `record` after the ones before it, with its base version. */
  function save(record: T, method: 'POST' | 'PATCH', url: string, body: unknown): Promise<void> {
    // A save waiting behind one refused as changed or deleted was made from the same older copy, so
    // it is refused with it. After any other failure, which has reported itself, this one still goes.
    const previous = (saving.get(record.id) ?? Promise.resolve()).catch((error: unknown) => {
      if (error instanceof DalHttpError && (error.status === 409 || error.status === 404)) throw error;
    });
    const sent = previous.then(async () => {
      const version = versions.get(record.id);
      const request = jsonRequest(method, body);
      try {
        await apiFetch(url, version === undefined ? request : { ...request, headers: { ...request.headers, [BASE_VERSION_HEADER]: version } });
        note(record);
      } catch (error) {
        // The stored copy a 409 sends back is the base for the next save.
        if (error instanceof DalHttpError && error.current) versions.set(record.id, error.current.updatedAt);
        throw error;
      }
    });
    saving.set(record.id, sent);
    const settled = () => {
      if (saving.get(record.id) === sent) saving.delete(record.id);
    };
    sent.then(settled, settled);
    return sent;
  }

  /** A list, get or create that notes the copies it brings back. */
  const noting = {
    list: (list: () => Promise<T[]>) => async (): Promise<T[]> => {
      const records = await list();
      records.forEach(note);
      return records;
    },
    get: (get: (id: string) => Promise<T | null>) => async (id: string): Promise<T | null> => {
      const record = await get(id);
      if (record) note(record);
      return record;
    },
    create: (create: (record: T) => Promise<T>) => async (record: T): Promise<T> => {
      const created = await create(record);
      note(record);
      return created;
    },
  };
  return { save, noting };
}

/** Project saves, and gate decisions, which move their project. */
function projectRequests(): { projects: DataAccessLayer['projects']; recordDecision: DataAccessLayer['gateReviews']['record'] } {
  const base = '/api/dal/projects';
  const requests = recordRequests<PrismProject>(base);
  const { save, noting } = versionedSaves<PrismProject>();
  return {
    projects: {
      ...requests,
      list: noting.list(requests.list),
      get: noting.get((id) => getById(`${base}/${id}`)),
      create: noting.create(requests.create),
      update: (id, project) => save(project, 'PATCH', `${base}/${id}`, project),
    },
    recordDecision: (review, project) => save(project, 'POST', '/api/dal/gate-reviews', { review, project }),
  };
}

/** Scorecard saves carry their version too: a director's replaces every rater's row, one added since included. */
function scorecardRequests(): DataAccessLayer['scorecards'] {
  const base = '/api/dal/scorecards';
  // Scorecard ids are URL-encoded; the other routes take the id as it is.
  const url = (id: string) => `${base}/${encodeURIComponent(id)}`;
  const requests = recordRequests<ScorecardRecord>(base, url);
  const { save, noting } = versionedSaves<ScorecardRecord>();
  return {
    ...requests,
    list: noting.list(requests.list),
    listByProject: async (projectId) => listByProject(base, projectId),
    get: noting.get((id) => getById(url(id))),
    create: noting.create(requests.create),
    update: (id, scorecard) => save(scorecard, 'PATCH', url(id), scorecard),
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

export function createApiDAL(): DataAccessLayer {
  const ideas = recordRequests<IdeaModel>('/api/dal/ideas');
  const gateReviews = recordRequests<GateReviewRecord>('/api/dal/gate-reviews');
  const scenarios = recordRequests<Scenario>('/api/dal/scenarios');
  const postLaunchReviews = recordRequests<PostLaunchReview>('/api/dal/post-launch-reviews');

  const { projects, recordDecision } = projectRequests();

  return {
    projects,

    ideas: {
      ...ideas,
      get: async (id) => findInList(ideas.list, id),
    },

    gateReviews: {
      ...gateReviews,
      record: recordDecision,
      get: async (id) => findInList(gateReviews.list, id),
      listByProject: async (projectId) => listByProject('/api/dal/gate-reviews', projectId),
    },

    scenarios: {
      ...scenarios,
      get: async (id) => findInList(scenarios.list, id),
    },

    objectives: {
      ...recordRequests<Objective>('/api/dal/objectives'),
      get: async (id) => getById(`/api/dal/objectives/${id}`),
    },

    scorecards: scorecardRequests(),

    postLaunchReviews: {
      ...postLaunchReviews,
      get: async (id) => findInList(postLaunchReviews.list, id),
      listByProject: async (projectId) => listByProject('/api/dal/post-launch-reviews', projectId),
    },

    portfolio: {
      get: async () => (await apiFetch('/api/dal/portfolio')).json(),
      upsert: async (portfolio) => {
        await apiFetch('/api/dal/portfolio', jsonRequest('PUT', portfolio));
      },
    },

    settings: {
      get: async (key) => (await apiFetch(`/api/dal/settings?key=${encodeURIComponent(key)}`)).json(),
      set: async (key, value) => {
        await apiFetch('/api/dal/settings', jsonRequest('PUT', { key, value }));
      },
    },

    replaceAll: async (snapshot) => {
      await apiFetch('/api/dal/replace-all', jsonRequest('POST', snapshot));
    },
  };
}
