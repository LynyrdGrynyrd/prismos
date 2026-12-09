/**
 * PrismOS DAL — localStorage implementation.
 *
 * The only code that reads or writes the shared localStorage keys. Reads
 * validate each record with Zod and skip invalid ones; writes throw on failure.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import { PortfolioSchema, PortfolioSettingsSchema } from '@/modules/portfolio/model/prism-portfolio';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { PostLaunchReviewSchema } from '@/modules/gates/model/post-launch-review';
import type { DataAccessLayer } from './dal';
import { ReplaceAllSnapshotSchema, type ReplaceAllSnapshot } from './replace-all-snapshot';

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

// Writes throw (e.g. QuotaExceededError) so the caller can tell the user the
// save failed instead of silently losing it.
function writeArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(items));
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
  window.localStorage.setItem(key, JSON.stringify(value));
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

  update(id: string, record: ZodProject): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(
      PROJECTS_KEY,
      existing.map(p => (p.id === id ? record : p)),
    );
  },

  /** Also deletes what the DB cascades (db/schema.ts): gate reviews, post-launch reviews and scenario links. */
  delete(id: string): void {
    const existing = readArray(PROJECTS_KEY, PrismProjectSchema);
    writeArray(PROJECTS_KEY, existing.filter(p => p.id !== id));
    writeArray(GATE_REVIEWS_KEY, readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema).filter(r => r.projectId !== id));
    writeArray(
      POST_LAUNCH_REVIEWS_KEY,
      readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema).filter(r => r.projectId !== id),
    );
    writeArray(
      SCENARIOS_KEY,
      readArray(SCENARIOS_KEY, ScenarioSchema).map(s => ({
        ...s,
        includedProjectIds: s.includedProjectIds.filter(projectId => projectId !== id),
      })),
    );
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

  update(id: string, record: ZodIdea): void {
    const existing = readArray(IDEAS_KEY, IdeaModelSchema);
    writeArray(
      IDEAS_KEY,
      existing.map(i => (i.id === id ? record : i)),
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

  update(id: string, record: ZodGateReview): void {
    const existing = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
    writeArray(
      GATE_REVIEWS_KEY,
      existing.map(r => (r.id === id ? record : r)),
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

  update(id: string, record: ZodScenario): void {
    const existing = readArray(SCENARIOS_KEY, ScenarioSchema);
    writeArray(
      SCENARIOS_KEY,
      existing.map(s => (s.id === id ? record : s)),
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

  update(id: string, record: ZodPostLaunchReview): void {
    const existing = readArray(POST_LAUNCH_REVIEWS_KEY, PostLaunchReviewSchema);
    writeArray(
      POST_LAUNCH_REVIEWS_KEY,
      existing.map(r => (r.id === id ? record : r)),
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
  window.localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(store));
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
    writeSettings(rest);
  },
};

// ---------------------------------------------------------------------------
// Unified DAL export (matches interface shape expected by composition/data/dal.ts)
// ---------------------------------------------------------------------------

export const localStorageDAL = {
  projects: {
    list: async () => projectsDAL.list(),
    get: async (id: string) => projectsDAL.get(id),
    create: async (project: ZodProject) => {
      projectsDAL.create(project);
      return project;
    },
    update: async (id: string, record: ZodProject) => {
      projectsDAL.update(id, record);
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
    update: async (id: string, record: ZodIdea) => {
      ideasDAL.update(id, record);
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
    update: async (id: string, record: ZodGateReview) => {
      gateReviewsDAL.update(id, record);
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
    update: async (id: string, record: ZodScenario) => {
      scenariosDAL.update(id, record);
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
    update: async (id: string, record: ZodPostLaunchReview) => {
      postLaunchReviewsDAL.update(id, record);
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
  /** All or nothing: copy the raw keys, write, re-read every key strictly, and put the copies back on any error. */
  replaceAll: async (snapshot: ReplaceAllSnapshot) => {
    const keys = [PROJECTS_KEY, IDEAS_KEY, PORTFOLIO_KEY, GATE_REVIEWS_KEY, SCENARIOS_KEY, POST_LAUNCH_REVIEWS_KEY];
    const copies = keys.map((key) => [key, window.localStorage.getItem(key)] as const);
    const reread = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? 'null');
    try {
      writeArray(PROJECTS_KEY, snapshot.projects);
      writeArray(IDEAS_KEY, snapshot.ideas);
      writeObject(PORTFOLIO_KEY, snapshot.portfolio);
      writeArray(GATE_REVIEWS_KEY, snapshot.gateReviews);
      writeArray(SCENARIOS_KEY, snapshot.scenarios);
      writeArray(POST_LAUNCH_REVIEWS_KEY, snapshot.postLaunchReviews);
      ReplaceAllSnapshotSchema.parse({
        projects: reread(PROJECTS_KEY),
        ideas: reread(IDEAS_KEY),
        portfolio: reread(PORTFOLIO_KEY),
        gateReviews: reread(GATE_REVIEWS_KEY),
        scenarios: reread(SCENARIOS_KEY),
        postLaunchReviews: reread(POST_LAUNCH_REVIEWS_KEY),
      });
    } catch (error) {
      for (const [key, value] of copies) {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      }
      throw error;
    }
  },
} satisfies DataAccessLayer & {
  portfolioSettings: typeof portfolioSettingsDAL;
};

export type LocalStorageDAL = typeof localStorageDAL;
