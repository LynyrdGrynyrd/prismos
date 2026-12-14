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
import { ScenarioSchema } from '@/modules/scenarios/model/scenario';
import type { Objective } from '@/modules/strategy/model/objectives';
import { ObjectiveSchema } from '@/modules/strategy/model/objectives';
import type { ScorecardRecord } from '@/modules/strategy/model/scorecards';
import { ScorecardRecordSchema } from '@/modules/strategy/model/scorecards';
import type { PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { StoredPostLaunchReviewSchema, withReviewType } from '@/modules/gates/model/post-launch-review';
import { z } from '@/shared/lib/zod';
import { LEGACY_ANALYTICS_KEY, STORAGE_KEYS } from '@/platform/storage/client-storage';
import type { DataAccessLayer } from './dal';
import { ReplaceAllSnapshotSchema, type ReplaceAllSnapshot } from './replace-all-snapshot';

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

function readArray<T>(key: string, schema: z.ZodType<T>): T[] {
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

function readObject<T>(key: string, schema: z.ZodType<T>): T | null {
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

const LegacyAnalyticsSchema = z.object({
  portfolioRevenue: z.number().min(0),
  gridlockThreshold: z.number().int().min(1),
});

/**
 * Settings that hold neither revenue nor the gridlock threshold take the values this browser kept
 * before D-20; the next settings save writes them to the record. An unreadable old value is skipped.
 */
function withLegacyAnalytics(portfolio: Portfolio): Portfolio {
  const { settings } = portfolio;
  if (settings.portfolioRevenue !== undefined || settings.gridlockThreshold !== undefined) return portfolio;
  const raw = readRaw(LEGACY_ANALYTICS_KEY);
  if (!raw) return portfolio;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return portfolio;
  }
  const legacy = LegacyAnalyticsSchema.safeParse(parsed);
  return legacy.success ? { ...portfolio, settings: { ...settings, ...legacy.data } } : portfolio;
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
  if (typeof window === 'undefined' || failures.has(STORAGE_KEYS.projects)) return;
  const raw = readRaw(STORAGE_KEYS.projects);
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
      console.warn(`[dal-client] Gate decisions in "${STORAGE_KEYS.projects}" could not be read.`, parsed.error.issues);
      recordFailure(STORAGE_KEYS.projects, raw, readArray(STORAGE_KEYS.projects, StoredPrismProjectSchema));
      return;
    }
    legacy.push(parsed.data);
  }
  if (legacy.length === 0) return;

  const reviews = readArray(STORAGE_KEYS.gateReviews, GateReviewRecordSchema);
  if (failures.has(STORAGE_KEYS.gateReviews)) {
    recordFailure(STORAGE_KEYS.projects, raw, readArray(STORAGE_KEYS.projects, StoredPrismProjectSchema));
    return;
  }
  writeArray(STORAGE_KEYS.gateReviews, [...reviews, ...reviewsFromLegacyProjects(legacy, reviews)]);
  writeArray(
    STORAGE_KEYS.projects,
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
function readPostLaunchReviews(): PostLaunchReview[] {
  const stored = readArray(STORAGE_KEYS.postLaunchReviews, StoredPostLaunchReviewSchema);
  const legacy = stored.some((review) => review.reviewType === undefined);
  const completed = new Set(legacy ? readProjects().filter((p) => p.status === 'completed').map((p) => p.id) : []);
  const reviews = stored.map((review) => withReviewType(review, completed));
  if (!legacy || failures.has(STORAGE_KEYS.postLaunchReviews)) return reviews;
  if (failures.has(STORAGE_KEYS.projects)) recordFailure(STORAGE_KEYS.postLaunchReviews, readRaw(STORAGE_KEYS.postLaunchReviews) ?? '', reviews);
  else writeArray(STORAGE_KEYS.postLaunchReviews, reviews);
  return reviews;
}

function readProjects(): PrismProject[] {
  upgradeLegacyGateDecisions();
  return readArray(STORAGE_KEYS.projects, StoredPrismProjectSchema);
}

function readGateReviews(): GateReviewRecord[] {
  upgradeLegacyGateDecisions();
  return readArray(STORAGE_KEYS.gateReviews, GateReviewRecordSchema);
}

const readIdeas = () => readArray(STORAGE_KEYS.ideas, IdeaModelSchema);
const readScenarios = () => readArray(STORAGE_KEYS.scenarios, ScenarioSchema);
const readObjectives = () => readArray(STORAGE_KEYS.objectives, ObjectiveSchema);
const readScorecards = () => readArray(STORAGE_KEYS.scorecards, ScorecardRecordSchema);

/** The portfolio settings older versions kept under their own key; a first DB-mode boot builds a portfolio from them. */
export function readLegacyPortfolioSettings(): PortfolioSettings | null {
  return readObject(STORAGE_KEYS.portfolioSettings, PortfolioSettingsSchema);
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/** One key's list, get, create, update and delete. `read` parses the key, upgrading older records first. */
function recordStore<T extends { id: string }>(key: string, read: () => T[]) {
  return {
    list: async () => read(),
    get: async (id: string) => read().find((record) => record.id === id) ?? null,
    create: async (record: T) => {
      writeArray(key, [...read(), record]);
      return record;
    },
    update: async (id: string, record: T) => {
      writeArray(key, read().map((stored) => (stored.id === id ? record : stored)));
    },
    delete: async (id: string) => {
      writeArray(key, read().filter((stored) => stored.id !== id));
    },
  };
}

/** A record store for records that belong to a project, with listByProject. */
function projectRecordStore<T extends { id: string; projectId: string }>(key: string, read: () => T[]) {
  return {
    ...recordStore(key, read),
    listByProject: async (projectId: string) => read().filter((record) => record.projectId === projectId),
  };
}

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

// ---------------------------------------------------------------------------
// App settings (key-value store)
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

// ---------------------------------------------------------------------------
// The DataAccessLayer (composition/data/dal.ts)
// ---------------------------------------------------------------------------

export const localStorageDAL = {
  projects: {
    ...recordStore(STORAGE_KEYS.projects, readProjects),
    /** Also deletes what the DB cascades (db/schema.ts): gate reviews, post-launch reviews, scorecards and scenario links. */
    delete: async (id: string) => {
      // Read all five first, so a key that cannot be read stops the delete before anything is written.
      const projects = readProjects();
      const gateReviews = readGateReviews();
      const postLaunchReviews = readPostLaunchReviews();
      const scenarios = readScenarios();
      const scorecards = readScorecards();
      assertWritable(STORAGE_KEYS.projects, STORAGE_KEYS.gateReviews, STORAGE_KEYS.postLaunchReviews, STORAGE_KEYS.scenarios, STORAGE_KEYS.scorecards);
      writeArray(STORAGE_KEYS.projects, projects.filter(p => p.id !== id));
      writeArray(STORAGE_KEYS.scorecards, scorecards.filter(s => s.projectId !== id));
      writeArray(STORAGE_KEYS.gateReviews, gateReviews.filter(r => r.projectId !== id));
      writeArray(STORAGE_KEYS.postLaunchReviews, postLaunchReviews.filter(r => r.projectId !== id));
      writeArray(
        STORAGE_KEYS.scenarios,
        scenarios.map(s => ({
          ...s,
          includedProjectIds: s.includedProjectIds.filter(projectId => projectId !== id),
        })),
      );
    },
  },
  ideas: recordStore(STORAGE_KEYS.ideas, readIdeas),
  portfolio: {
    get: async () => {
      const portfolio = readObject(STORAGE_KEYS.portfolio, PortfolioSchema);
      return portfolio && withLegacyAnalytics(portfolio);
    },
    upsert: async (portfolio: Portfolio) => {
      writeObject(STORAGE_KEYS.portfolio, portfolio);
    },
  },
  gateReviews: projectRecordStore(STORAGE_KEYS.gateReviews, readGateReviews),
  scenarios: recordStore(STORAGE_KEYS.scenarios, readScenarios),
  objectives: {
    ...recordStore(STORAGE_KEYS.objectives, readObjectives),
    create: async (objective: Objective) => {
      const stored = readObjectives();
      // As the database's key does, so two tabs moving the same OKRs store each one once.
      if (stored.some((other) => other.id === objective.id)) throw new Error(`Objective ${objective.id} is already stored`);
      writeArray(STORAGE_KEYS.objectives, [...stored, objective]);
      return objective;
    },
  },
  scorecards: {
    ...projectRecordStore(STORAGE_KEYS.scorecards, readScorecards),
    create: async (scorecard: ScorecardRecord) => {
      const stored = readScorecards();
      assertScorecardFree(stored, scorecard, null);
      writeArray(STORAGE_KEYS.scorecards, [...stored, scorecard]);
      return scorecard;
    },
    update: async (id: string, record: ScorecardRecord) => {
      const stored = readScorecards();
      if (!stored.some((scorecard) => scorecard.id === id)) return;
      assertScorecardFree(stored, record, id);
      writeArray(STORAGE_KEYS.scorecards, stored.map((scorecard) => (scorecard.id === id ? record : scorecard)));
    },
  },
  postLaunchReviews: projectRecordStore(STORAGE_KEYS.postLaunchReviews, readPostLaunchReviews),
  settings: {
    get: async (key: string) => readSettings()[key],
    set: async (key: string, value: unknown) => {
      const store = readSettings();
      store[key] = value;
      writeSettings(store);
    },
  },
  /** All or nothing: copy the raw keys, write, re-read every key strictly, and put the copies back on any error. */
  replaceAll: async (snapshot: ReplaceAllSnapshot) => {
    const keys = [STORAGE_KEYS.projects, STORAGE_KEYS.ideas, STORAGE_KEYS.portfolio, STORAGE_KEYS.gateReviews, STORAGE_KEYS.scenarios, STORAGE_KEYS.postLaunchReviews, STORAGE_KEYS.objectives, STORAGE_KEYS.scorecards];
    const copies = keys.map((key) => [key, window.localStorage.getItem(key)] as const);
    const reread = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? 'null');
    try {
      writeArray(STORAGE_KEYS.projects, snapshot.projects);
      writeArray(STORAGE_KEYS.ideas, snapshot.ideas);
      writeObject(STORAGE_KEYS.portfolio, snapshot.portfolio);
      writeArray(STORAGE_KEYS.gateReviews, snapshot.gateReviews);
      writeArray(STORAGE_KEYS.scenarios, snapshot.scenarios);
      writeArray(STORAGE_KEYS.postLaunchReviews, snapshot.postLaunchReviews);
      writeArray(STORAGE_KEYS.objectives, snapshot.objectives);
      writeArray(STORAGE_KEYS.scorecards, snapshot.scorecards);
      ReplaceAllSnapshotSchema.parse({
        projects: reread(STORAGE_KEYS.projects),
        ideas: reread(STORAGE_KEYS.ideas),
        portfolio: reread(STORAGE_KEYS.portfolio),
        gateReviews: reread(STORAGE_KEYS.gateReviews),
        scenarios: reread(STORAGE_KEYS.scenarios),
        postLaunchReviews: reread(STORAGE_KEYS.postLaunchReviews),
        objectives: reread(STORAGE_KEYS.objectives),
        scorecards: reread(STORAGE_KEYS.scorecards),
      });
    } catch (error) {
      for (const [key, value] of copies) {
        if (value === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, value);
      }
      throw error;
    }
  },
} satisfies DataAccessLayer;
