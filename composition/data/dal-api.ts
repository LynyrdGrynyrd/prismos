/**
 * API-proxy DAL implementation — client-side only.
 *
 * Calls the Next.js API routes under /api/dal/ which wrap dal-server.ts.
 * Use this in DB mode when running in the browser.
 */

import type { DataAccessLayer } from './dal';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';

async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`DAL API error ${res.status}: ${url}`);
  return res;
}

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
      await apiFetch(itemUrl(id), { method: 'DELETE' });
    },
  };
}

/** GET /:id, on the routes that have one: null on a 404. */
async function getById<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`DAL API error ${res.status}`);
  return res.json();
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
  // Scorecard ids are URL-encoded; the other routes take the id as it is.
  const scorecardUrl = (id: string) => `/api/dal/scorecards/${encodeURIComponent(id)}`;

  return {
    projects: {
      ...recordRequests<PrismProject>('/api/dal/projects'),
      get: async (id) => getById(`/api/dal/projects/${id}`),
      bulkCreate: async (projects) => {
        for (const project of projects) {
          await apiFetch('/api/dal/projects', jsonRequest('POST', project));
        }
      },
    },

    ideas: {
      ...ideas,
      get: async (id) => findInList(ideas.list, id),
    },

    gateReviews: {
      ...gateReviews,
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

    scorecards: {
      ...recordRequests<ScorecardRecord>('/api/dal/scorecards', scorecardUrl),
      listByProject: async (projectId) => listByProject('/api/dal/scorecards', projectId),
      get: async (id) => getById(scorecardUrl(id)),
    },

    postLaunchReviews: {
      ...postLaunchReviews,
      get: async (id) => findInList(postLaunchReviews.list, id),
      listByProject: async (projectId) => listByProject('/api/dal/post-launch-reviews', projectId),
    },

    portfolio: {
      get: async () => {
        const res = await fetch('/api/dal/portfolio');
        if (!res.ok) return null;
        return res.json();
      },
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
