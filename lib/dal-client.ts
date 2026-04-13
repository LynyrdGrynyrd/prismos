/**
 * PrismOS DAL — localStorage implementation.
 *
 * Implements the DAL interface using localStorage with the exact same keys and
 * Zod safeParse-on-read patterns used by the existing Zustand slices.
 *
 * If lib/dal.ts (the interface definition) has not been created yet by the
 * parallel task, the interface is defined inline below and updated once dal.ts
 * lands. Import from '@/lib/dal' takes priority at runtime.
 */

import type { PrismProject } from '@/types/prism-project';
import { PrismProjectSchema } from '@/types/prism-project';
import type { IdeaModel } from '@/types/idea-model';
import { IdeaModelSchema } from '@/types/idea-model';
import type { Portfolio, PortfolioSettings } from '@/types/prism-portfolio';
import { PortfolioSchema, PortfolioSettingsSchema } from '@/types/prism-portfolio';
import type { GateReviewRecord } from '@/types/gate-review';
import { GateReviewRecordSchema } from '@/types/gate-review';
import type { Scenario } from '@/types/scenario';
import { ScenarioSchema } from '@/types/scenario';
import type { PostLaunchReview } from '@/types/post-launch-review';
import { PostLaunchReviewSchema } from '@/types/post-launch-review';
import type { DataAccessLayer } from './dal';

// Duck-typed schema interface avoids resolving z.ZodType from any specific Zod
// instance (Next.js bundles its own compiled copy, causing TS2719 "two different
// types with this name" errors when z.ZodType is used directly as a parameter).
interface SafeParseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false; error: { issues: unknown[] } };
}

// Re-export TS interface types as the public API — callers (slices) use these.
type ZodProject = PrismProject;
type ZodIdea = IdeaModel;
type ZodPortfolio = Portfolio;
type ZodPortfolioSettings = PortfolioSettings;
type ZodGateReview = GateReviewRecord;
type ZodScenario = Scenario;
type ZodPostLaunchReview = PostLaunchReview;

// ---------------------------------------------------------------------------
// localStorage keys — must match slice constants exactly
// ---------------------------------------------------------------------------

const PROJECTS_KEY = 'prismos-prism-projects';
const IDEAS_KEY = 'prismos-prism-ideas';
const PORTFOLIO_KEY = 'prismos-prism-portfolio';
const PORTFOLIO_SETTINGS_KEY = 'prismos-portfolio-settings';
const GATE_REVIEWS_KEY = 'prismos-gate-reviews';
const SCENARIOS_KEY = 'prismos-scenarios';
const POST_LAUNCH_REVIEWS_KEY = 'prismos-post-launch-reviews';
const APP_SETTINGS_KEY = 'prismos-app-settings';

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

function readArray<T>(key: string, schema: SafeParseSchema<T>): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: T[] = [];
    for (const item of parsed) {
      const r = schema.safeParse(item);
      if (r.success) {
        results.push(r.data);
      } else {
        console.warn(`[dal-client] Skipping invalid item in "${key}".`, r.error.issues);
      }
    }
    return results;
  } catch (err) {
    console.warn(`[dal-client] Failed to read "${key}".`, err);
    return [];
  }
}

function writeArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    console.error(`[dal-client] Failed to write "${key}".`, err);
  }
}

function readObject<T>(key: string, schema: SafeParseSchema<T>): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    const r = schema.safeParse(parsed);
    if (r.success) return r.data;
    console.warn(`[dal-client] Invalid object in "${key}".`, r.error.issues);
    return null;
  } catch (err) {
    console.warn(`[dal-client] Failed to read object "${key}".`, err);
    return null;
  }
}

function writeObject<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`[dal-client] Failed to write object "${key}".`, err);
  }
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const projectsDAL = {
  list(): ZodProject[] {
    return readArray(PROJECTS_KEY, PrismProjectSchema);
  },

  get(id: string): ZodProject | null {
    return readArray(PROJECTS_KEY, PrismProjectSchema).find((project) => project.id === id) ?? null;
  },

  create(item: ZodProject): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(PROJECTS_KEY, [...existing, item]);
  },

  update(id: string, patch: Partial<ZodProject>): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(
      PROJECTS_KEY,
      existing.map(p => (p.id === id ? { ...p, ...patch } : p)),
    );
  },

  delete(id: string): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(PROJECTS_KEY, existing.filter(p => p.id !== id));
  },

  bulkCreate(items: ZodProject[]): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(PROJECTS_KEY, [...existing, ...items]);
  },

  /** Replace entire array — used by demo-data loader and import. */
  replaceAll(items: ZodProject[]): void {
    writeArray(PROJECTS_KEY, items);
  },

  /** Low-level write used by financial-calculator cross-slice updates. */
  writeRaw(projects: ZodProject[]): void {
    writeArray(PROJECTS_KEY, projects);
  },
};

// ---------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------

export const ideasDAL = {
  list(): ZodIdea[] {
    return readArray(IDEAS_KEY, IdeaModelSchema);
  },

  get(id: string): ZodIdea | null {
    return readArray(IDEAS_KEY, IdeaModelSchema).find((idea) => idea.id === id) ?? null;
  },

  create(item: ZodIdea): void {
    const existing = readArray(IDEAS_KEY, IdeaModelSchema);
    writeArray(IDEAS_KEY, [...existing, item]);
  },

  update(id: string, patch: Partial<ZodIdea>): void {
    const existing = readArray(IDEAS_KEY, IdeaModelSchema);
    writeArray(
      IDEAS_KEY,
      existing.map(i => (i.id === id ? { ...i, ...patch } : i)),
    );
  },

  delete(id: string): void {
    const existing = readArray(IDEAS_KEY, IdeaModelSchema);
    writeArray(IDEAS_KEY, existing.filter(i => i.id !== id));
  },

  bulkCreate(items: ZodIdea[]): void {
    const existing = readArray(IDEAS_KEY, IdeaModelSchema);
    writeArray(IDEAS_KEY, [...existing, ...items]);
  },

  replaceAll(items: ZodIdea[]): void {
    writeArray(IDEAS_KEY, items);
  },
};

// ---------------------------------------------------------------------------
// Portfolio (single object)
// ---------------------------------------------------------------------------

export const portfolioDAL = {
  get(): ZodPortfolio | null {
    return readObject(PORTFOLIO_KEY, PortfolioSchema);
  },

  upsert(value: ZodPortfolio): void {
    writeObject(PORTFOLIO_KEY, value);
  },
};

// ---------------------------------------------------------------------------
// Portfolio Settings (single object)
// ---------------------------------------------------------------------------

export const portfolioSettingsDAL = {
  get(): ZodPortfolioSettings | null {
    return readObject(PORTFOLIO_SETTINGS_KEY, PortfolioSettingsSchema);
  },

  upsert(value: ZodPortfolioSettings): void {
    writeObject(PORTFOLIO_SETTINGS_KEY, value);
  },
};

// ---------------------------------------------------------------------------
// Gate Reviews
// ---------------------------------------------------------------------------

export const gateReviewsDAL = {
  list(): ZodGateReview[] {
    return readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
  },

  listByProject(projectId: string): ZodGateReview[] {
    return readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema).filter((review) => review.projectId === projectId);
  },

  get(id: string): ZodGateReview | null {
    return readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema).find((review) => review.id === id) ?? null;
  },

  create(item: ZodGateReview): void {
    const existing = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
    writeArray(GATE_REVIEWS_KEY, [...existing, item]);
  },

  update(id: string, patch: Partial<ZodGateReview>): void {
    const existing = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
    writeArray(
      GATE_REVIEWS_KEY,
      existing.map(r => (r.id === id ? { ...r, ...patch } : r)),
    );
  },

  delete(id: string): void {
    const existing = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
    writeArray(GATE_REVIEWS_KEY, existing.filter(r => r.id !== id));
  },

  bulkCreate(items: ZodGateReview[]): void {
    const existing = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
    writeArray(GATE_REVIEWS_KEY, [...existing, ...items]);
  },
};

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export const scenariosDAL = {
  list(): ZodScenario[] {
    return readArray(SCENARIOS_KEY, ScenarioSchema);
  },

  get(id: string): ZodScenario | null {
    return readArray(SCENARIOS_KEY, ScenarioSchema).find((scenario) => scenario.id === id) ?? null;
  },

  create(item: ZodScenario): void {
    const existing = readArray(SCENARIOS_KEY, ScenarioSchema);
    writeArray(SCENARIOS_KEY, [...existing, item]);
  },

  update(id: string, patch: Partial<ZodScenario>): void {
    const existing = readArray(SCENARIOS_KEY, ScenarioSchema);
    writeArray(
      SCENARIOS_KEY,
      existing.map(s => (s.id === id ? { ...s, ...patch } : s)),
    );
  },

  delete(id: string): void {
    const existing = readArray(SCENARIOS_KEY, ScenarioSchema);
    writeArray(SCENARIOS_KEY, existing.filter(s => s.id !== id));
  },

  bulkCreate(items: ZodScenario[]): void {
    const existing = readArray(SCENARIOS_KEY, ScenarioSchema);
    writeArray(SCENARIOS_KEY, [...existing, ...items]);
  },
};

// ---------------------------------------------------------------------------
// Post-Launch Reviews
// ---------------------------------------------------------------------------

export const postLaunchReviewsDAL = {
  list(): ZodPostLaunchReview[] {
    return readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
  },

  listByProject(projectId: string): ZodPostLaunchReview[] {
    return readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema)
      .filter((review) => review.projectId === projectId);
  },

  get(id: string): ZodPostLaunchReview | null {
    return readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema).find((review) => review.id === id) ?? null;
  },

  create(item: ZodPostLaunchReview): void {
    const existing = readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
    writeArray(POST_LAUNCH_REVIEWS_KEY, [...existing, item]);
  },

  update(id: string, patch: Partial<ZodPostLaunchReview>): void {
    const existing = readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
    writeArray(
      POST_LAUNCH_REVIEWS_KEY,
      existing.map(r => (r.id === id ? { ...r, ...patch } : r)),
    );
  },

  delete(id: string): void {
    const existing = readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
    writeArray(POST_LAUNCH_REVIEWS_KEY, existing.filter(r => r.id !== id));
  },

  bulkCreate(items: ZodPostLaunchReview[]): void {
    const existing = readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
    writeArray(POST_LAUNCH_REVIEWS_KEY, [...existing, ...items]);
  },
};

// ---------------------------------------------------------------------------
// App Settings (key-value store)
// ---------------------------------------------------------------------------

type SettingsStore = Record<string, unknown>;

function readSettings(): SettingsStore {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(APP_SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    return parsed as SettingsStore;
  } catch {
    return {};
  }
}

function writeSettings(store: SettingsStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(store));
  } catch (err) {
    console.error('[dal-client] Failed to write app settings.', err);
  }
}

export const appSettingsDAL = {
  get<T>(key: string): T | undefined {
    const store = readSettings();
    return store[key] as T | undefined;
  },

  set<T>(key: string, value: T): void {
    const store = readSettings();
    store[key] = value;
    writeSettings(store);
  },

  delete(key: string): void {
    const store = readSettings();
    const { [key]: _, ...rest } = store;
    writeSettings(rest as typeof store);
    writeSettings(store);
  },
};

// ---------------------------------------------------------------------------
// Unified DAL export (matches interface shape expected by lib/dal.ts)
// ---------------------------------------------------------------------------

export const localStorageDAL = {
  projects: {
    list: async () => projectsDAL.list(),
    get: async (id: string) => projectsDAL.get(id),
    create: async (project: ZodProject) => {
      projectsDAL.create(project);
      return project;
    },
    update: async (id: string, patch: Partial<ZodProject>) => {
      projectsDAL.update(id, patch);
    },
    delete: async (id: string) => {
      projectsDAL.delete(id);
    },
    bulkCreate: async (projects: ZodProject[]) => {
      projectsDAL.bulkCreate(projects);
    },
  },
  ideas: {
    list: async () => ideasDAL.list(),
    get: async (id: string) => ideasDAL.get(id),
    create: async (idea: ZodIdea) => {
      ideasDAL.create(idea);
      return idea;
    },
    update: async (id: string, patch: Partial<ZodIdea>) => {
      ideasDAL.update(id, patch);
    },
    delete: async (id: string) => {
      ideasDAL.delete(id);
    },
  },
  portfolio: {
    get: async () => portfolioDAL.get(),
    upsert: async (portfolio: ZodPortfolio) => {
      portfolioDAL.upsert(portfolio);
    },
  },
  portfolioSettings: portfolioSettingsDAL,
  gateReviews: {
    list: async () => gateReviewsDAL.list(),
    listByProject: async (projectId: string) => gateReviewsDAL.listByProject(projectId),
    get: async (id: string) => gateReviewsDAL.get(id),
    create: async (review: ZodGateReview) => {
      gateReviewsDAL.create(review);
      return review;
    },
    update: async (id: string, patch: Partial<ZodGateReview>) => {
      gateReviewsDAL.update(id, patch);
    },
    delete: async (id: string) => {
      gateReviewsDAL.delete(id);
    },
  },
  scenarios: {
    list: async () => scenariosDAL.list(),
    get: async (id: string) => scenariosDAL.get(id),
    create: async (scenario: ZodScenario) => {
      scenariosDAL.create(scenario);
      return scenario;
    },
    update: async (id: string, patch: Partial<ZodScenario>) => {
      scenariosDAL.update(id, patch);
    },
    delete: async (id: string) => {
      scenariosDAL.delete(id);
    },
  },
  postLaunchReviews: {
    list: async () => postLaunchReviewsDAL.list(),
    listByProject: async (projectId: string) => postLaunchReviewsDAL.listByProject(projectId),
    get: async (id: string) => postLaunchReviewsDAL.get(id),
    create: async (review: ZodPostLaunchReview) => {
      postLaunchReviewsDAL.create(review);
      return review;
    },
    update: async (id: string, patch: Partial<ZodPostLaunchReview>) => {
      postLaunchReviewsDAL.update(id, patch);
    },
    delete: async (id: string) => {
      postLaunchReviewsDAL.delete(id);
    },
  },
  settings: {
    get: async (key: string) => appSettingsDAL.get(key),
    set: async (key: string, value: unknown) => {
      appSettingsDAL.set(key, value);
    },
  },
} satisfies DataAccessLayer & {
  portfolioSettings: typeof portfolioSettingsDAL;
};

export type LocalStorageDAL = typeof localStorageDAL;
