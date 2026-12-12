/**
 * API-proxy DAL implementation — client-side only.
 *
 * Calls the Next.js API routes under /api/dal/ which wrap dal-server.ts.
 * Use this in DB mode when running in the browser.
 */

import type { DataAccessLayer } from './dal';

async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`DAL API error ${res.status}: ${url}`);
  return res;
}

export function createApiDAL(): DataAccessLayer {
  return {
    projects: {
      list: async () => {
        const res = await apiFetch('/api/dal/projects');
        return res.json();
      },
      get: async (id) => {
        const res = await fetch(`/api/dal/projects/${id}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`DAL API error ${res.status}`);
        return res.json();
      },
      create: async (project) => {
        const res = await apiFetch('/api/dal/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(project),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/projects/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/projects/${id}`, { method: 'DELETE' });
      },
      bulkCreate: async (projects) => {
        for (const p of projects) {
          await apiFetch('/api/dal/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(p),
          });
        }
      },
    },

    ideas: {
      list: async () => {
        const res = await apiFetch('/api/dal/ideas');
        return res.json();
      },
      get: async (id) => {
        const ideas = await (async () => {
          const res = await apiFetch('/api/dal/ideas');
          return res.json();
        })();
        return ideas.find((idea: { id: string }) => idea.id === id) ?? null;
      },
      create: async (idea) => {
        const res = await apiFetch('/api/dal/ideas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(idea),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/ideas/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/ideas/${id}`, { method: 'DELETE' });
      },
    },

    gateReviews: {
      list: async () => {
        const res = await apiFetch('/api/dal/gate-reviews');
        return res.json();
      },
      get: async (id) => {
        const reviews = await (async () => {
          const res = await apiFetch('/api/dal/gate-reviews');
          return res.json();
        })();
        return reviews.find((review: { id: string }) => review.id === id) ?? null;
      },
      listByProject: async (projectId) => {
        const res = await apiFetch(`/api/dal/gate-reviews?projectId=${encodeURIComponent(projectId)}`);
        return res.json();
      },
      create: async (review) => {
        const res = await apiFetch('/api/dal/gate-reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(review),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/gate-reviews/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/gate-reviews/${id}`, { method: 'DELETE' });
      },
    },

    scenarios: {
      list: async () => {
        const res = await apiFetch('/api/dal/scenarios');
        return res.json();
      },
      get: async (id) => {
        const scenarios = await (async () => {
          const res = await apiFetch('/api/dal/scenarios');
          return res.json();
        })();
        return scenarios.find((scenario: { id: string }) => scenario.id === id) ?? null;
      },
      create: async (scenario) => {
        const res = await apiFetch('/api/dal/scenarios', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(scenario),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/scenarios/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/scenarios/${id}`, { method: 'DELETE' });
      },
    },

    objectives: {
      list: async () => {
        const res = await apiFetch('/api/dal/objectives');
        return res.json();
      },
      get: async (id) => {
        const res = await fetch(`/api/dal/objectives/${id}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`DAL API error ${res.status}`);
        return res.json();
      },
      create: async (objective) => {
        const res = await apiFetch('/api/dal/objectives', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(objective),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/objectives/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/objectives/${id}`, { method: 'DELETE' });
      },
    },

    scorecards: {
      list: async () => {
        const res = await apiFetch('/api/dal/scorecards');
        return res.json();
      },
      listByProject: async (projectId) => {
        const res = await apiFetch(`/api/dal/scorecards?projectId=${encodeURIComponent(projectId)}`);
        return res.json();
      },
      get: async (id) => {
        const res = await fetch(`/api/dal/scorecards/${encodeURIComponent(id)}`);
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`DAL API error ${res.status}`);
        return res.json();
      },
      create: async (scorecard) => {
        const res = await apiFetch('/api/dal/scorecards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(scorecard),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/scorecards/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/scorecards/${encodeURIComponent(id)}`, { method: 'DELETE' });
      },
    },

    postLaunchReviews: {
      list: async () => {
        const res = await apiFetch('/api/dal/post-launch-reviews');
        return res.json();
      },
      get: async (id) => {
        const reviews = await (async () => {
          const res = await apiFetch('/api/dal/post-launch-reviews');
          return res.json();
        })();
        return reviews.find((review: { id: string }) => review.id === id) ?? null;
      },
      listByProject: async (projectId) => {
        const res = await apiFetch(`/api/dal/post-launch-reviews?projectId=${encodeURIComponent(projectId)}`);
        return res.json();
      },
      create: async (review) => {
        const res = await apiFetch('/api/dal/post-launch-reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(review),
        });
        return res.json();
      },
      update: async (id, record) => {
        await apiFetch(`/api/dal/post-launch-reviews/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record),
        });
      },
      delete: async (id) => {
        await apiFetch(`/api/dal/post-launch-reviews/${id}`, { method: 'DELETE' });
      },
    },

    portfolio: {
      get: async () => {
        const res = await fetch('/api/dal/portfolio');
        if (!res.ok) return null;
        return res.json();
      },
      upsert: async (settings) => {
        await apiFetch('/api/dal/portfolio', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings),
        });
      },
    },

    settings: {
      get: async (key) => {
        const res = await apiFetch(`/api/dal/settings?key=${encodeURIComponent(key)}`);
        return res.json();
      },
      set: async (key, value) => {
        await apiFetch('/api/dal/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value }),
        });
      },
    },

    replaceAll: async (snapshot) => {
      await apiFetch('/api/dal/replace-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
    },
  };
}
