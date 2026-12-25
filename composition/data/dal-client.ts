/**
 * PrismOS DAL — localStorage implementation.
 *
 * The only code that reads or writes the shared localStorage keys. Reads
 * validate each record with Zod and skip invalid ones; writes throw on failure.
 * A key that holds anything unreadable is recorded as a storage failure, and
 * writes to it throw until resetStoredData(key), so the raw value is never
 * overwritten before the user has had the chance to download it.
 *
 * Another tab may write the same keys. An update is made from the copy this page last read: one
 * whose record is gone, or has changed since, is refused (DalHttpError 404 or 409), and
 * watchSharedData() tells the page what another tab changed.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import { StoredPrismProjectSchema } from '@/modules/projects/model/prism-project';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import { PortfolioSchema, PortfolioSettingsSchema, withLegacyAnalytics, type LegacyAnalytics } from '@/modules/portfolio/model/prism-portfolio';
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
import * as z from '@/shared/lib/zod';
import { DATA_FORMAT_KEY, LEGACY_ANALYTICS_KEY, PREVIOUS_DATA_KEY, SHARED_DATA_KEYS, STORAGE_KEYS } from '@/platform/storage/client-storage';
import type { DataAccessLayer } from './dal';
import { DATA_FORMAT, isNewerFormat } from './data-format';
import { DalHttpError, OutdatedPageError, StorageClearedError, StorageFullError } from './dal-http-error';
import type { PreviousData, PreviousUpdate } from './previous-data';
import type { ProjectWrite } from './project-write';
import type { SharedData } from './shared-data';
import { ReplaceAllSnapshotSchema, type ReplaceAllSnapshot } from './replace-all-snapshot';

const APP_SETTINGS_KEY = 'prismos-app-settings';

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

/** A stored value that did not parse. Writes to its key throw until resetStoredData(key). */
export interface StorageFailure {
  key: string;
  raw: string;
  /** How many records did not parse; null when they cannot be counted, as in a text that is not JSON. */
  unread: number | null;
  /** How many records did, which a reset keeps. */
  kept: number;
}

/** What parsed, kept for resetStoredData: the readable records, or null for an object. */
const failures = new Map<string, { raw: string; readable: unknown[] | null; unread: number | null }>();
let failureList: readonly StorageFailure[] = [];
const failureListeners = new Set<() => void>();

function publishFailures(): void {
  failureList = [...failures].map(([key, { raw, readable, unread }]) => ({ key, raw, unread, kept: readable?.length ?? 0 }));
  for (const listener of failureListeners) listener();
}

function recordFailure(key: string, raw: string, readable: unknown[] | null, unread: number | null = null): void {
  if (failures.get(key)?.raw === raw) return;
  failures.set(key, { raw, readable, unread });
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

/** The shared keys that held data when the page loaded or saved it; null until watchSharedData(). */
let heldKeys: Set<string> | null = null;
/**
 * Whether the browser's site data was cleared under the page, which then holds the only copy. It
 * stays so, whatever another tab stores meanwhile (a new one stores the sample data), until this
 * page's data is saved again.
 */
let cleared = false;
/** A save was refused since the clear, so the page shows something no other copy has. */
let refusedSinceCleared = false;

/** Each record store's versions (`recordStore`) with how to read what is stored now. */
const everyVersion: { versions: Map<string, string>; read: () => StoredRecord[] }[] = [];
/** The portfolio as this page last read or stored it: its id and `updatedAt`, checked as a record's version is. */
let portfolioVersion: string | null = null;

function setCleared(now: boolean): void {
  if (now === cleared) return;
  cleared = now;
  refusedSinceCleared = false;
  publishFailures();
}

/** Whether the saved data was cleared; every save then throws. */
function checkCleared(): boolean {
  if (heldKeys !== null && heldKeys.size > 0 && [...heldKeys].every((key) => readRaw(key) === null)) setCleared(true);
  return cleared;
}

/** Whether storage holds all this page shows: another tab, open at the same clear, has saved the same data again. */
function savedAgainElsewhere(): boolean {
  if (refusedSinceCleared) return false;
  const portfolio = readObject(STORAGE_KEYS.portfolio, PortfolioSchema);
  if (!portfolio || versionOf(portfolio) !== portfolioVersion) return false;
  return everyVersion.every(({ versions, read }) => {
    const stored = new Map(read().map(({ id, updatedAt }) => [id, updatedAt]));
    return [...versions].every(([id, version]) => (stored.get(id) ?? '') >= version);
  });
}

/** Whether this browser's saved data was cleared while the page was open (useSyncExternalStore, with subscribeStorageFailures). */
export function getStorageCleared(): boolean {
  return cleared;
}

let outdated = false;

/**
 * Whether a newer build has saved the data here (DATA_FORMAT). The records this page read lost the
 * fields it does not know, at any depth, and nothing tells one of those from a field the user
 * cleared: so it saves nothing rather than strip them.
 */
function checkOutdated(): boolean {
  const now = isNewerFormat(readRaw(DATA_FORMAT_KEY) ?? '');
  if (now !== outdated) {
    outdated = now;
    publishFailures();
  }
  return now;
}

/** Whether this page is an older build than the one that saved the data (useSyncExternalStore, with subscribeStorageFailures). */
export function getPageOutdated(): boolean {
  return outdated;
}

/** Keeps the records that parsed, drops the rest (an unreadable object is removed), and unblocks the key. */
export function resetStoredData(key: string): void {
  const failure = failures.get(key);
  if (!failure) return;
  // Another tab may have written the key since: that is the newer data, and only the failure goes.
  if (readRaw(key) === failure.raw) {
    if (failure.readable === null) {
      window.localStorage.removeItem(key);
      heldKeys?.delete(key);
    } else window.localStorage.setItem(key, JSON.stringify(failure.readable));
  }
  failures.delete(key);
  publishFailures();
}

/** Forgets, without writing, what this page has read of storage: failures and record versions. For tests that write storage themselves. */
export function resetStorageFailuresForTests(): void {
  failures.clear();
  heldKeys = null;
  cleared = false;
  refusedSinceCleared = false;
  outdated = false;
  for (const { versions } of everyVersion) versions.clear();
  portfolioVersion = null;
  publishFailures();
}

/** Refuses a save once the saved data was cleared, or a newer build has saved it. */
function assertCurrent(): void {
  if (checkCleared()) {
    refusedSinceCleared = true;
    throw new StorageClearedError();
  }
  if (checkOutdated()) throw new OutdatedPageError();
}

/** Throws for a key that could not be read; `assertWritable` also refuses as `assertCurrent` does. */
function assertRead(...keys: string[]): void {
  const blocked = keys.find((key) => failures.has(key));
  if (blocked) throw new Error(`"${blocked}" could not be read, so it is not saved over. Download or reset it first.`);
}

function assertWritable(...keys: string[]): void {
  assertCurrent();
  assertRead(...keys);
}

let persistRequested = false;

/** Asks the browser once, after the first save, not to evict this site's storage. */
function requestPersistentStorage(): void {
  if (persistRequested || !('storage' in navigator) || navigator.storage === undefined) return;
  persistRequested = true;
  navigator.storage.persist().catch((err: unknown) => console.warn('[dal-client] storage.persist() failed.', err));
}

/** Throws when the browser blocks storage: that is a failed read, not an empty key. */
function readRaw(key: string): string | null {
  return window.localStorage.getItem(key);
}

/** The stored value, for a read about to parse it. A failure noted for another value, repaired since in another tab, is over. */
function readForParsing(key: string): string | null {
  const raw = readRaw(key);
  const failure = failures.get(key);
  if (failure && failure.raw !== raw) {
    failures.delete(key);
    publishFailures();
  }
  return raw;
}

function readArray<T>(key: string, schema: z.ZodType<T>): T[] {
  if (typeof window === 'undefined') return [];
  const raw = readForParsing(key);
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
  if (results.length < parsed.length) recordFailure(key, raw, results, parsed.length - results.length);
  return results;
}

/** A failed write as the caller hears of it: storage that is full says so, and whether the undo copy is part of it. */
function writeError(error: unknown): unknown {
  const full = error instanceof DOMException && error.name === 'QuotaExceededError';
  return full ? new StorageFullError(readRaw(PREVIOUS_DATA_KEY) !== null, error) : error;
}

// Writes throw (storage is full, or a key could not be read) so the
// caller can tell the user the save failed instead of silently losing it.
function writeArray<T>(key: string, items: T[]): void {
  writeKey(key, items);
}

function writeKey(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  assertWritable(key);
  try {
    if (readRaw(DATA_FORMAT_KEY) !== DATA_FORMAT) window.localStorage.setItem(DATA_FORMAT_KEY, DATA_FORMAT);
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw writeError(error);
  }
  heldKeys?.add(key);
  requestPersistentStorage();
}

/**
 * Writes several keys, all or nothing, and returns how to put the old values back. A value of
 * `undefined` removes its key. Near the storage limit new values fit only once the old ones are
 * gone, and the old ones only once the new ones are: so a write that does not fit is tried again
 * with the keys emptied first, and putting back empties them first too.
 */
function writeTogether(entries: readonly (readonly [key: string, value: unknown])[]): () => void {
  const texts = [
    ...entries.map(([key, value]) => [key, value === undefined ? null : JSON.stringify(value)] as const),
    [DATA_FORMAT_KEY, DATA_FORMAT] as const,
  ];
  const copies = texts.map(([key]) => [key, window.localStorage.getItem(key)] as const);
  const empty = () => texts.forEach(([key]) => window.localStorage.removeItem(key));
  const setAll = (values: readonly (readonly [key: string, text: string | null])[]) => {
    for (const [key, text] of values) {
      if (text === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, text);
    }
  };
  const write = () => setAll(texts);
  const putBack = () => {
    empty();
    setAll(copies);
  };
  try {
    write();
  } catch {
    try {
      empty();
      write();
    } catch (error) {
      putBack();
      throw writeError(error);
    }
  }
  for (const key of SHARED_DATA_KEYS) if (heldKeys && readRaw(key) !== null) heldKeys.add(key);
  requestPersistentStorage();
  return putBack;
}

function readObject<T>(key: string, schema: z.ZodType<T>): T | null {
  if (typeof window === 'undefined') return null;
  const raw = readForParsing(key);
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
 * The revenue and gridlock threshold this browser once kept under a key of its own, which settings that hold
 * neither take (`withLegacyAnalytics`); the next settings save writes them to the record. An
 * unreadable old value is skipped.
 */
function readLegacyAnalytics(): LegacyAnalytics | undefined {
  const raw = readRaw(LEGACY_ANALYTICS_KEY);
  if (!raw) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  const legacy = LegacyAnalyticsSchema.safeParse(parsed);
  return legacy.success ? legacy.data : undefined;
}

// ---------------------------------------------------------------------------
// Legacy gate decisions
// ---------------------------------------------------------------------------

/**
 * An older project carries its gate decisions in `gateDecisions`. Before projects or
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
// Legacy post-launch reviews
// ---------------------------------------------------------------------------

/**
 * An older post-launch review has no `reviewType`; `withReviewType` reads it from the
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

interface StoredRecord {
  id: string;
  updatedAt: string;
}

/**
 * One key's list, get, create, update and delete, as `methods`. `read` parses the key, upgrading
 * older records first. A refused project save carries the stored project (`asProject`), as the API's 409 does.
 */
function recordStore<T extends StoredRecord>(key: string, read: () => T[], asProject: (stored: T) => PrismProject | undefined = () => undefined) {
  /** Each record's `updatedAt` as this page last read or stored it, which its next save is made from. */
  const versions = new Map<string, string>();
  everyVersion.push({ versions, read });
  const note = (record: T): void => {
    versions.set(record.id, record.updatedAt);
  };

  /** The stored records with `record` in its place; throws when the stored copy is gone or is not the one this page read. */
  function replaced(id: string, record: T): T[] {
    assertCurrent();
    const records = read();
    assertRead(key);
    const stored = records.find((other) => other.id === id);
    if (!stored) throw new DalHttpError(`"${id}" is no longer in "${key}"`, 404);
    const version = versions.get(id);
    if (version !== undefined && version !== stored.updatedAt) {
      // The stored copy is what the page shows after a refusal, and so what its next save is made from.
      note(stored);
      throw new DalHttpError(`"${id}" in "${key}" changed since this page read it`, 409, asProject(stored));
    }
    return records.map((other) => (other.id === id ? record : other));
  }

  const methods = {
    list: async () => {
      const records = read();
      // After a clear, what another tab stored is not what this page shows.
      if (!cleared) {
        versions.clear();
        records.forEach(note);
      }
      return records;
    },
    get: async (id: string) => read().find((record) => record.id === id) ?? null,
    create: async (record: T) => {
      writeArray(key, [...read(), record]);
      note(record);
      return record;
    },
    update: async (id: string, record: T) => {
      writeArray(key, replaced(id, record));
      note(record);
    },
    delete: async (id: string) => {
      writeArray(key, read().filter((stored) => stored.id !== id));
    },
  };
  return { methods, replaced, note };
}

/** One project's records of a kind. */
const byProject = <T extends { projectId: string }>(read: () => T[]) => async (projectId: string) =>
  read().filter((record) => record.projectId === projectId);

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

const projectStore = recordStore(STORAGE_KEYS.projects, readProjects, (project) => project);
const gateReviewStore = recordStore(STORAGE_KEYS.gateReviews, readGateReviews);
const objectiveStore = recordStore(STORAGE_KEYS.objectives, readObjectives);
const scorecardStore = recordStore(STORAGE_KEYS.scorecards, readScorecards);

const versionOf = ({ id, updatedAt }: Portfolio) => `${id} ${updatedAt}`;

export const localStorageDAL = {
  projects: {
    ...projectStore.methods,
    /** Also deletes what the DB cascades (db/schema.ts): gate reviews, post-launch reviews, scorecards and scenario links. */
    delete: async (id: string) => {
      // Read all five first, so a key that cannot be read stops the delete before anything is written.
      const projects = readProjects();
      const gateReviews = readGateReviews();
      const postLaunchReviews = readPostLaunchReviews();
      const scenarios = readScenarios();
      const scorecards = readScorecards();
      assertWritable(STORAGE_KEYS.projects, STORAGE_KEYS.gateReviews, STORAGE_KEYS.postLaunchReviews, STORAGE_KEYS.scenarios, STORAGE_KEYS.scorecards);
      writeTogether([
        [STORAGE_KEYS.projects, projects.filter((p) => p.id !== id)],
        [STORAGE_KEYS.scorecards, scorecards.filter((s) => s.projectId !== id)],
        [STORAGE_KEYS.gateReviews, gateReviews.filter((r) => r.projectId !== id)],
        [STORAGE_KEYS.postLaunchReviews, postLaunchReviews.filter((r) => r.projectId !== id)],
        [
          STORAGE_KEYS.scenarios,
          scenarios.map((s) => ({ ...s, includedProjectIds: s.includedProjectIds.filter((projectId) => projectId !== id) })),
        ],
      ]);
    },
    saveTogether: async (writes: readonly ProjectWrite[], previous?: PreviousUpdate | null) => {
      assertCurrent();
      const stored = readProjects();
      assertRead(STORAGE_KEYS.projects);
      const versions = new Map(stored.map(({ id, updatedAt }) => [id, updatedAt]));
      if (writes.some(({ id, base }) => (versions.get(id) ?? null) !== base)) throw new DalHttpError('A project changed since this page read it', 409);
      const removedIds = new Set(writes.filter(({ project }) => project === null).map(({ id }) => id));
      if (removedIds.size > 0) {
        const { scorecards, gateReviews, postLaunchReviews, scenarios } = STORAGE_KEYS;
        const owners = [...readScorecards(), ...readGateReviews(), ...readPostLaunchReviews()].map(({ projectId }) => projectId);
        const inScenarios = readScenarios().flatMap(({ includedProjectIds }) => includedProjectIds);
        assertRead(scorecards, gateReviews, postLaunchReviews, scenarios);
        if ([...owners, ...inScenarios].some((id) => removedIds.has(id))) throw new DalHttpError('A project to remove has records of its own', 409);
      }
      const written = writes.flatMap(({ project }) => project ?? []);
      const writtenById = new Map(written.map((project) => [project.id, project]));
      const kept = stored.filter(({ id }) => !removedIds.has(id)).map((project) => writtenById.get(project.id) ?? project);
      const added = written.filter(({ id }) => !versions.has(id));
      writeTogether([
        [STORAGE_KEYS.projects, [...kept, ...added]],
        // Null drops the kept copy: writeTogether removes the key of an undefined value.
        ...(previous === undefined ? [] : [[PREVIOUS_DATA_KEY, previous ?? undefined] as const]),
      ]);
    },
  },
  ideas: recordStore(STORAGE_KEYS.ideas, readIdeas).methods,
  portfolio: {
    get: async () => {
      const portfolio = readObject(STORAGE_KEYS.portfolio, PortfolioSchema);
      if (!cleared) portfolioVersion = portfolio && versionOf(portfolio);
      return portfolio && withLegacyAnalytics(portfolio, readLegacyAnalytics());
    },
    upsert: async (portfolio: Portfolio) => {
      const stored = readObject(STORAGE_KEYS.portfolio, PortfolioSchema);
      assertWritable(STORAGE_KEYS.portfolio);
      if (stored && portfolioVersion !== null && versionOf(stored) !== portfolioVersion) {
        portfolioVersion = versionOf(stored);
        throw new DalHttpError('The portfolio changed since this page read it', 409);
      }
      writeKey(STORAGE_KEYS.portfolio, portfolio);
      portfolioVersion = versionOf(portfolio);
    },
  },
  gateReviews: {
    ...gateReviewStore.methods,
    listByProject: byProject(readGateReviews),
    record: async (review: GateReviewRecord, project: PrismProject) => {
      const projects = projectStore.replaced(project.id, project);
      const reviews = [...readGateReviews(), review];
      assertWritable(STORAGE_KEYS.gateReviews, STORAGE_KEYS.projects);
      writeTogether([
        [STORAGE_KEYS.gateReviews, reviews],
        [STORAGE_KEYS.projects, projects],
      ]);
      gateReviewStore.note(review);
      projectStore.note(project);
    },
  },
  scenarios: recordStore(STORAGE_KEYS.scenarios, readScenarios).methods,
  objectives: {
    ...objectiveStore.methods,
    create: async (objective: Objective) => {
      // As the database's key does, so two tabs moving the same OKRs store each one once.
      if (readObjectives().some((other) => other.id === objective.id)) throw new Error(`Objective ${objective.id} is already stored`);
      return objectiveStore.methods.create(objective);
    },
  },
  scorecards: {
    ...scorecardStore.methods,
    listByProject: byProject(readScorecards),
    create: async (scorecard: ScorecardRecord) => {
      assertScorecardFree(readScorecards(), scorecard, null);
      return scorecardStore.methods.create(scorecard);
    },
    update: async (id: string, record: ScorecardRecord) => {
      assertScorecardFree(readScorecards(), record, id);
      return scorecardStore.methods.update(id, record);
    },
  },
  postLaunchReviews: {
    ...recordStore(STORAGE_KEYS.postLaunchReviews, readPostLaunchReviews).methods,
    listByProject: byProject(readPostLaunchReviews),
  },
  settings: {
    get: async (key: string) => readSettings()[key],
    set: async (key: string, value: unknown) => {
      const store = readSettings();
      store[key] = value;
      writeSettings(store);
    },
  },
  /** All or nothing: write every key, re-read each strictly, and put the old values back on any error. */
  replaceAll: async (snapshot: ReplaceAllSnapshot, previous?: PreviousData) => {
    const { projects, ideas, portfolio, gateReviews, scenarios, postLaunchReviews, objectives, scorecards } = STORAGE_KEYS;
    // Storage cleared under the page is no reason to refuse: this writes every key anew.
    if (checkOutdated()) throw new OutdatedPageError();
    assertRead(projects, ideas, portfolio, gateReviews, scenarios, postLaunchReviews, objectives, scorecards);
    const putBack = writeTogether([
      [projects, snapshot.projects],
      [ideas, snapshot.ideas],
      [portfolio, snapshot.portfolio],
      [gateReviews, snapshot.gateReviews],
      [scenarios, snapshot.scenarios],
      [postLaunchReviews, snapshot.postLaunchReviews],
      [objectives, snapshot.objectives],
      [scorecards, snapshot.scorecards],
      [PREVIOUS_DATA_KEY, previous],
    ]);
    const reread = (key: string): unknown => JSON.parse(window.localStorage.getItem(key) ?? 'null');
    try {
      ReplaceAllSnapshotSchema.parse({
        projects: reread(projects),
        ideas: reread(ideas),
        portfolio: reread(portfolio),
        gateReviews: reread(gateReviews),
        scenarios: reread(scenarios),
        postLaunchReviews: reread(postLaunchReviews),
        objectives: reread(objectives),
        scorecards: reread(scorecards),
      });
    } catch (error) {
      putBack();
      throw error;
    }
    portfolioVersion = versionOf(snapshot.portfolio);
    setCleared(false);
  },
} satisfies DataAccessLayer;

// ---------------------------------------------------------------------------
// Other tabs
// ---------------------------------------------------------------------------

/** One edit in another tab can write several keys, each its own event: they are told together after this long. */
const OTHER_TAB_SETTLE_MS = 50;

/**
 * Tells the page which kinds of data another tab changed, so it can read them again, and from now
 * on notices when the browser's saved data is cleared (then it says so instead: the page's copy is
 * the only one left, see getStorageCleared). Returns how to stop.
 */
export function watchSharedData(onChange: (kinds: SharedData[]) => void): () => void {
  const kinds = Object.keys(STORAGE_KEYS).filter((kind): kind is SharedData => kind !== 'portfolioSettings');
  heldKeys = new Set(kinds.map((kind) => STORAGE_KEYS[kind]).filter((key) => readRaw(key) !== null));
  checkOutdated();
  const changed = new Set<SharedData>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  function onStorage(event: StorageEvent): void {
    // A null key is a whole clear, by the user or the browser: the app never does one. Noted at once,
    // since another tab may be filling storage again already.
    if (event.key === null && heldKeys !== null && heldKeys.size > 0) setCleared(true);
    if (event.key === DATA_FORMAT_KEY) checkOutdated();
    for (const kind of kinds) if (event.key === null || event.key === STORAGE_KEYS[kind]) changed.add(kind);
    if (changed.size === 0) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const told = [...changed];
      changed.clear();
      if (checkCleared() && savedAgainElsewhere()) setCleared(false);
      if (!cleared) onChange(told);
    }, OTHER_TAB_SETTLE_MS);
  }

  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('storage', onStorage);
    clearTimeout(timer);
    heldKeys = null;
  };
}
