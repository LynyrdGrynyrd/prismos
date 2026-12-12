/**
 * PrismOS DAL — localStorage implementation.
 *
 * The only code that reads or writes the shared localStorage keys. Reads
 * validate each record with Zod and skip invalid ones; writes throw on failure.
 * A key that holds anything unreadable is recorded as a storage failure, and
 * writes to it throw until resetStoredData(key), so the raw value is never
 * overwritten before the user has had the chance to download it.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import { StoredPrismProjectSchema } from '@/modules/projects/model/prism-project';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import { PortfolioSchema, PortfolioSettingsSchema } from '@/modules/portfolio/model/prism-portfolio';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import {
  LegacyProjectDecisionsSchema,
  reviewsFromLegacyProjects,
  type LegacyProjectDecisions,
} from '@/modules/gates/model/legacy-gate-decision';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import { ObjectiveSchema } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import { ScorecardRecordSchema } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { StoredPostLaunchReviewSchema, withReviewType } from '@/modules/gates/model/post-launch-review';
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
const OBJECTIVES_KEY = 'prismos-objectives';
const SCORECARDS_KEY = 'prismos-scorecards';
const POST_LAUNCH_REVIEWS_KEY = 'prismos-post-launch-reviews';
const APP_SETTINGS_KEY = 'prismos-app-settings';

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

/** A stored value that did not parse. Writes to its key throw until resetStoredData(key). */
export interface StorageFailure {
  key: string;
  raw: string;
}

/** What parsed, kept for resetStoredData: the readable records, or null for an object. */
const failures = new Map<string, { raw: string; readable: unknown }>();
let failureList: readonly StorageFailure[] = [];
const failureListeners = new Set<() => void>();

function publishFailures(): void {
  failureList = [...failures].map(([key, { raw }]) => ({ key, raw }));
  for (const listener of failureListeners) listener();
}

function recordFailure(key: string, raw: string, readable: unknown): void {
  if (failures.get(key)?.raw === raw) return;
  failures.set(key, { raw, readable });
  publishFailures();
}

/** The keys that could not be read, as one array that changes only when they do (useSyncExternalStore). */
export function getStorageFailures(): readonly StorageFailure[] {
  return failureList;
}

export function subscribeStorageFailures(listener: () => void): () => void {
  failureListeners.add(listener);
  return () => failureListeners.delete(listener);
}

/** Keeps the records that parsed, drops the rest (an unreadable object is removed), and unblocks the key. */
export function resetStoredData(key: string): void {
  const failure = failures.get(key);
  if (!failure) return;
  if (failure.readable === null) window.localStorage.removeItem(key);
  else window.localStorage.setItem(key, JSON.stringify(failure.readable));
  failures.delete(key);
  publishFailures();
}

/** Forgets every recorded failure without writing. Call it after a test that stores unreadable data. */
export function resetStorageFailuresForTests(): void {
  failures.clear();
  publishFailures();
}

function assertWritable(...keys: string[]): void {
  const blocked = keys.find((key) => failures.has(key));
  if (blocked) throw new Error(`"${blocked}" could not be read, so it is not saved over. Download or reset it first.`);
}

let persistRequested = false;

/** Asks the browser once, after the first save, not to evict this site's storage (pre-launch F12). */
function requestPersistentStorage(): void {
  if (persistRequested || !('storage' in navigator) || navigator.storage === undefined) return;
  persistRequested = true;
  navigator.storage.persist().catch((err: unknown) => console.warn('[dal-client] storage.persist() failed.', err));
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch (err) {
    console.warn(`[dal-client] Failed to read "${key}".`, err);
    return null;
  }
}

function readArray<T>(key: string, schema: SafeParseSchema<T>): T[] {
  if (typeof window === 'undefined') return [];
  const raw = readRaw(key);
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn(`[dal-client] "${key}" is not JSON.`, err);
    recordFailure(key, raw, []);
    return [];
  }
  if (!Array.isArray(parsed)) {
    console.warn(`[dal-client] "${key}" is not a list.`);
    recordFailure(key, raw, []);
    return [];
  }
  const results: T[] = [];
  for (const item of parsed) {
    const r = schema.safeParse(item);
    if (r.success) {
      results.push(r.data);
    } else {
      console.warn(`[dal-client] Skipping invalid item in "${key}".`, r.error.issues);
    }
  }
  if (results.length < parsed.length) recordFailure(key, raw, results);
  return results;
}

// Writes throw (e.g. QuotaExceededError, or a key that could not be read) so the
// caller can tell the user the save failed instead of silently losing it.
function writeArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  assertWritable(key);
  window.localStorage.setItem(key, JSON.stringify(items));
  requestPersistentStorage();
}

function readObject<T>(key: string, schema: SafeParseSchema<T>): T | null {
  if (typeof window === 'undefined') return null;
  const raw = readRaw(key);
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.warn(`[dal-client] "${key}" is not JSON.`, err);
    recordFailure(key, raw, null);
    return null;
  }
  const r = schema.safeParse(parsed);
  if (r.success) return r.data;
  console.warn(`[dal-client] Invalid object in "${key}".`, r.error.issues);
  recordFailure(key, raw, null);
  return null;
}

function writeObject<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  assertWritable(key);
  window.localStorage.setItem(key, JSON.stringify(value));
  requestPersistentStorage();
}

// ---------------------------------------------------------------------------
// Legacy gate decisions (G-01)
// ---------------------------------------------------------------------------

/**
 * A project saved before G-01 carries its gate decisions in `gateDecisions`. Before projects or
 * gate reviews are read, those decisions become gate reviews and the key is dropped, so a project
 * write (which keeps only schema keys) cannot lose them. Review ids are derived from the decision,
 * so a review already stored is not added twice. Decisions that cannot be read, or reviews that
 * cannot be written yet, block the projects key like any unreadable data.
 */
export function upgradeLegacyGateDecisions(): void {
  if (typeof window === 'undefined' || failures.has(PROJECTS_KEY)) return;
  const raw = readRaw(PROJECTS_KEY);
  if (!raw?.includes('"gateDecisions"')) return;
  let items: unknown;
  try {
    items = JSON.parse(raw);
  } catch {
    return; // readArray records the unreadable key.
  }
  if (!Array.isArray(items)) return;
  const carriesDecisions = (item: unknown): item is Record<string, unknown> =>
    typeof item === 'object' && item !== null && 'gateDecisions' in item;

  const legacy: LegacyProjectDecisions[] = [];
  for (const item of items) {
    if (!carriesDecisions(item)) continue;
    const parsed = LegacyProjectDecisionsSchema.safeParse(item);
    if (!parsed.success) {
      console.warn(`[dal-client] Gate decisions in "${PROJECTS_KEY}" could not be read.`, parsed.error.issues);
      recordFailure(PROJECTS_KEY, raw, readArray(PROJECTS_KEY, StoredPrismProjectSchema));
      return;
    }
    legacy.push(parsed.data);
  }
  if (legacy.length === 0) return;

  const reviews = readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
  if (failures.has(GATE_REVIEWS_KEY)) {
    recordFailure(PROJECTS_KEY, raw, readArray(PROJECTS_KEY, StoredPrismProjectSchema));
    return;
  }
  writeArray(GATE_REVIEWS_KEY, [...reviews, ...reviewsFromLegacyProjects(legacy, reviews)]);
  writeArray(
    PROJECTS_KEY,
    items.map((item: unknown) => {
      if (!carriesDecisions(item)) return item;
      const { gateDecisions: _moved, ...project } = item;
      return project;
    }),
  );
}

// ---------------------------------------------------------------------------
// Legacy post-launch reviews (G-06)
// ---------------------------------------------------------------------------

/**
 * A post-launch review saved before G-06 has no `reviewType`; `withReviewType` reads it from the
 * project's status. The first read stores the answer, so reopening the project later does not
 * change it. Without every project the answer is a guess, so the key is then kept from being
 * saved over, like any unreadable data.
 */
function readPostLaunchReviews(): ZodPostLaunchReview[] {
  const stored = readArray(POST_LAUNCH_REVIEWS_KEY, StoredPostLaunchReviewSchema);
  const legacy = stored.some((review) => review.reviewType === undefined);
  const completed = new Set(legacy ? readProjects().filter((p) => p.status === 'completed').map((p) => p.id) : []);
  const reviews = stored.map((review) => withReviewType(review, completed));
  if (!legacy || failures.has(POST_LAUNCH_REVIEWS_KEY)) return reviews;
  if (failures.has(PROJECTS_KEY)) recordFailure(POST_LAUNCH_REVIEWS_KEY, readRaw(POST_LAUNCH_REVIEWS_KEY) ?? '', reviews);
  else writeArray(POST_LAUNCH_REVIEWS_KEY, reviews);
  return reviews;
}

function readProjects(): ZodProject[] {
  upgradeLegacyGateDecisions();
  return readArray(PROJECTS_KEY, StoredPrismProjectSchema);
}

function readGateReviews(): ZodGateReview[] {
  upgradeLegacyGateDecisions();
  return readArray(GATE_REVIEWS_KEY, GateReviewRecordSchema);
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export const projectsDAL = {
  list(): ZodProject[] {
    return readProjects();
  },

  get(id: string): ZodProject | null {
    return readProjects().find((project) => project.id === id) ?? null;
  },

  create(item: ZodProject): void {
    const existing = readProjects();
    writeArray(PROJECTS_KEY, [...existing, item]);
  },

  update(id: string, record: ZodProject): void {
    const existing = readProjects();
    writeArray(
      PROJECTS_KEY,
      existing.map(p => (p.id === id ? record : p)),
    );
  },

  /** Also deletes what the DB cascades (db/schema.ts): gate reviews, post-launch reviews, scorecards and scenario links. */
  delete(id: string): void {
    // Read all five first, so a key that cannot be read stops the delete before anything is written.
    const projects = readProjects();
    const gateReviews = readGateReviews();
    const postLaunchReviews = readPostLaunchReviews();
    const scenarios = readArray(SCENARIOS_KEY, ScenarioSchema);
    const scorecards = readArray(SCORECARDS_KEY, ScorecardRecordSchema);
    assertWritable(PROJECTS_KEY, GATE_REVIEWS_KEY, POST_LAUNCH_REVIEWS_KEY, SCENARIOS_KEY, SCORECARDS_KEY);
    writeArray(PROJECTS_KEY, projects.filter(p => p.id !== id));
    writeArray(SCORECARDS_KEY, scorecards.filter(s => s.projectId !== id));
    writeArray(GATE_REVIEWS_KEY, gateReviews.filter(r => r.projectId !== id));
    writeArray(POST_LAUNCH_REVIEWS_KEY, postLaunchReviews.filter(r => r.projectId !== id));
    writeArray(
      SCENARIOS_KEY,
      scenarios.map(s => ({
        ...s,
        includedProjectIds: s.includedProjectIds.filter(projectId => projectId !== id),
      })),
    );
  },

  bulkCreate(items: ZodProject[]): void {
    const existing = readProjects();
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
    return readGateReviews();
  },

  listByProject(projectId: string): ZodGateReview[] {
    return readGateReviews().filter((review) => review.projectId === projectId);
  },

  get(id: string): ZodGateReview | null {
    return readGateReviews().find((review) => review.id === id) ?? null;
  },

  create(item: ZodGateReview): void {
    const existing = readGateReviews();
    writeArray(GATE_REVIEWS_KEY, [...existing, item]);
  },

  update(id: string, record: ZodGateReview): void {
    const existing = readGateReviews();
    writeArray(
      GATE_REVIEWS_KEY,
      existing.map(r => (r.id === id ? record : r)),
    );
  },

  delete(id: string): void {
    const existing = readGateReviews();
    writeArray(GATE_REVIEWS_KEY, existing.filter(r => r.id !== id));
  },

  bulkCreate(items: ZodGateReview[]): void {
    const existing = readGateReviews();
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
// Objectives (S-04)
// ---------------------------------------------------------------------------

export const objectivesDAL = {
  list(): Objective[] {
    return readArray(OBJECTIVES_KEY, ObjectiveSchema);
  },

  get(id: string): Objective | null {
    return readArray(OBJECTIVES_KEY, ObjectiveSchema).find((objective) => objective.id === id) ?? null;
  },

  create(item: Objective): void {
    const stored = readArray(OBJECTIVES_KEY, ObjectiveSchema);
    // As the database's key does, so two tabs moving the same OKRs store each one once.
    if (stored.some((objective) => objective.id === item.id)) throw new Error(`Objective ${item.id} is already stored`);
    writeArray(OBJECTIVES_KEY, [...stored, item]);
  },

  update(id: string, record: Objective): void {
    writeArray(OBJECTIVES_KEY, readArray(OBJECTIVES_KEY, ObjectiveSchema).map((o) => (o.id === id ? record : o)));
  },

  delete(id: string): void {
    writeArray(OBJECTIVES_KEY, readArray(OBJECTIVES_KEY, ObjectiveSchema).filter((o) => o.id !== id));
  },
};

// ---------------------------------------------------------------------------
// Scorecards (S-09)
// ---------------------------------------------------------------------------

/** Refuses what the database's keys refuse: a stored id, or a second scorecard for one project, kind and gate. */
function assertScorecardFree(stored: readonly ScorecardRecord[], item: ScorecardRecord, replacing: string | null): void {
  for (const other of stored) {
    if (other.id === replacing) continue;
    if (other.id === item.id) throw new Error(`Scorecard ${item.id} is already stored`);
    if (other.projectId === item.projectId && other.kind === item.kind && other.gateNumber === item.gateNumber) {
      throw new Error(`Project ${item.projectId} already has a ${item.kind} scorecard for Gate ${item.gateNumber}`);
    }
  }
}

export const scorecardsDAL = {
  list(): ScorecardRecord[] {
    return readArray(SCORECARDS_KEY, ScorecardRecordSchema);
  },

  listByProject(projectId: string): ScorecardRecord[] {
    return readArray(SCORECARDS_KEY, ScorecardRecordSchema).filter((scorecard) => scorecard.projectId === projectId);
  },

  get(id: string): ScorecardRecord | null {
    return readArray(SCORECARDS_KEY, ScorecardRecordSchema).find((scorecard) => scorecard.id === id) ?? null;
  },

  create(item: ScorecardRecord): void {
    const stored = readArray(SCORECARDS_KEY, ScorecardRecordSchema);
    assertScorecardFree(stored, item, null);
    writeArray(SCORECARDS_KEY, [...stored, item]);
  },

  update(id: string, record: ScorecardRecord): void {
    const stored = readArray(SCORECARDS_KEY, ScorecardRecordSchema);
    if (!stored.some((scorecard) => scorecard.id === id)) return;
    assertScorecardFree(stored, record, id);
    writeArray(SCORECARDS_KEY, stored.map((scorecard) => (scorecard.id === id ? record : scorecard)));
  },

  delete(id: string): void {
    writeArray(SCORECARDS_KEY, readArray(SCORECARDS_KEY, ScorecardRecordSchema).filter((scorecard) => scorecard.id !== id));
  },
};

// ---------------------------------------------------------------------------
// Post-Launch Reviews
// ---------------------------------------------------------------------------

export const postLaunchReviewsDAL = {
  list(): ZodPostLaunchReview[] {
    return readPostLaunchReviews();
  },

  listByProject(projectId: string): ZodPostLaunchReview[] {
    return readPostLaunchReviews()
      .filter((review) => review.projectId === projectId);
  },

  get(id: string): ZodPostLaunchReview | null {
    return readPostLaunchReviews().find((review) => review.id === id) ?? null;
  },

  create(item: ZodPostLaunchReview): void {
    const existing = readPostLaunchReviews();
    writeArray(POST_LAUNCH_REVIEWS_KEY, [...existing, item]);
  },

  update(id: string, record: ZodPostLaunchReview): void {
    const existing = readPostLaunchReviews();
    writeArray(
      POST_LAUNCH_REVIEWS_KEY,
      existing.map(r => (r.id === id ? record : r)),
    );
  },

  delete(id: string): void {
    const existing = readPostLaunchReviews();
    writeArray(POST_LAUNCH_REVIEWS_KEY, existing.filter(r => r.id !== id));
  },

  bulkCreate(items: ZodPostLaunchReview[]): void {
    const existing = readPostLaunchReviews();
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
  objectives: {
    list: async () => objectivesDAL.list(),
    get: async (id: string) => objectivesDAL.get(id),
    create: async (objective: Objective) => {
      objectivesDAL.create(objective);
      return objective;
    },
    update: async (id: string, record: Objective) => {
      objectivesDAL.update(id, record);
    },
    delete: async (id: string) => {
      objectivesDAL.delete(id);
    },
  },
  scorecards: {
    list: async () => scorecardsDAL.list(),
    listByProject: async (projectId: string) => scorecardsDAL.listByProject(projectId),
    get: async (id: string) => scorecardsDAL.get(id),
    create: async (scorecard: ScorecardRecord) => {
      scorecardsDAL.create(scorecard);
      return scorecard;
    },
    update: async (id: string, record: ScorecardRecord) => {
      scorecardsDAL.update(id, record);
    },
    delete: async (id: string) => {
      scorecardsDAL.delete(id);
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
    const keys = [PROJECTS_KEY, IDEAS_KEY, PORTFOLIO_KEY, GATE_REVIEWS_KEY, SCENARIOS_KEY, POST_LAUNCH_REVIEWS_KEY, OBJECTIVES_KEY, SCORECARDS_KEY];
    const copies = keys.map((key) => [key, window.localStorage.getItem(key)] as const);
    const reread = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? 'null');
    try {
      writeArray(PROJECTS_KEY, snapshot.projects);
      writeArray(IDEAS_KEY, snapshot.ideas);
      writeObject(PORTFOLIO_KEY, snapshot.portfolio);
      writeArray(GATE_REVIEWS_KEY, snapshot.gateReviews);
      writeArray(SCENARIOS_KEY, snapshot.scenarios);
      writeArray(POST_LAUNCH_REVIEWS_KEY, snapshot.postLaunchReviews);
      writeArray(OBJECTIVES_KEY, snapshot.objectives);
      writeArray(SCORECARDS_KEY, snapshot.scorecards);
      ReplaceAllSnapshotSchema.parse({
        projects: reread(PROJECTS_KEY),
        ideas: reread(IDEAS_KEY),
        portfolio: reread(PORTFOLIO_KEY),
        gateReviews: reread(GATE_REVIEWS_KEY),
        scenarios: reread(SCENARIOS_KEY),
        postLaunchReviews: reread(POST_LAUNCH_REVIEWS_KEY),
        objectives: reread(OBJECTIVES_KEY),
        scorecards: reread(SCORECARDS_KEY),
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
