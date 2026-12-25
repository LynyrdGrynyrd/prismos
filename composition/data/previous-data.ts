import * as z from '@/shared/lib/zod';
import { DEFAULT_PORTFOLIO_SETTINGS, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { getDAL } from '@/composition/store/dal-provider';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { BROWSER_DATA_KEYS, PREVIOUS_DATA_KEY, SHARED_DATA_KEYS } from '@/platform/storage/client-storage';
import { ProjectWriteSchema } from './project-write';
import { SnapshotRecordsSchema, withoutOrphans } from './replace-all-snapshot';

/**
 * What the last import, sample data, Start Fresh or Clear All replaced: one copy, until the next
 * replace or CSV update. In localStorage mode it is stored beside the data, in the same write, so it survives a
 * reload; in DB mode this page holds it.
 */
const PreviousDataSchema = z.object({
  /** What took its place, as the user knows it: a file name, a sample set, "Clear All Data". */
  replacedBy: z.string(),
  /** ISO 8601. */
  replacedAt: z.string(),
  snapshot: SnapshotRecordsSchema,
  /** The per-browser values that went with it (`BROWSER_DATA_KEYS`). */
  browserData: z.partialRecord(z.enum(BROWSER_DATA_KEYS), z.string()),
});

export type PreviousData = z.output<typeof PreviousDataSchema>;

/** What the last CSV update changed: the writes that put those projects back, and nothing else. */
const PreviousUpdateSchema = PreviousDataSchema.pick({ replacedBy: true, replacedAt: true }).extend({ writes: z.array(ProjectWriteSchema) });

export type PreviousUpdate = z.output<typeof PreviousUpdateSchema>;

/** DB mode's copy. */
let held: PreviousData | PreviousUpdate | null = null;
const listeners = new Set<() => void>();

/** What Settings shows of the copy. */
interface PreviousDataInfo {
  replacedBy: string;
  replacedAt: string;
  projects: number;
  /** A CSV update's copy: only the projects it changed. */
  isUpdate: boolean;
}
/** Read once, since the copy can be megabytes: null when there is no copy, undefined until it is read. */
let shown: PreviousDataInfo | null | undefined;

function changed(): void {
  shown = undefined;
  for (const listener of listeners) listener();
}

/** The copy, or null when there is none (one that no longer reads counts as none). */
export function readPreviousData(): PreviousData | PreviousUpdate | null {
  if (isAuthEnabled()) return held;
  const raw = window.localStorage.getItem(PREVIOUS_DATA_KEY);
  if (raw === null) return null;
  try {
    const previous = z.union([PreviousDataSchema, PreviousUpdateSchema]).parse(JSON.parse(raw));
    if ('writes' in previous) return previous;
    // An older version kept what deleted projects left behind, which a replace refuses.
    return { ...previous, snapshot: withoutOrphans(previous.snapshot).data };
  } catch (error) {
    console.error('[previous-data] The kept copy could not be read.', error);
    return null;
  }
}

function infoOf(previous: PreviousData | PreviousUpdate): PreviousDataInfo {
  const isUpdate = 'writes' in previous;
  const projects = isUpdate ? previous.writes.length : previous.snapshot.projects.length;
  return { replacedBy: previous.replacedBy, replacedAt: previous.replacedAt, projects, isUpdate };
}

export function getPreviousDataInfo(): PreviousDataInfo | null {
  if (shown === undefined) {
    const previous = readPreviousData();
    shown = previous && infoOf(previous);
  }
  return shown;
}

/** For useSyncExternalStore; also hears another tab replace the copy. */
export function subscribePreviousData(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PREVIOUS_DATA_KEY || event.key === null) changed();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Call it after a replace or an update, with the copy that is now the one kept. localStorage mode has
 * stored it with the data; in DB mode this page holds it from here on. Tells the screens.
 */
export function previousDataReplaced(previous: PreviousData | PreviousUpdate | undefined): void {
  if (isAuthEnabled()) held = previous ?? null;
  changed();
}

/** Deletes the copy for good. */
export function deletePreviousData(): void {
  held = null;
  if (!isAuthEnabled()) window.localStorage.removeItem(PREVIOUS_DATA_KEY);
  changed();
}

/** Everything stored now, to keep before a replace; undefined when nothing is stored. Throws when any of it cannot be read. */
export async function currentData(replacedBy: string): Promise<PreviousData | undefined> {
  const dal = getDAL();
  const [projects, ideas, portfolio, gateReviews, postLaunchReviews, scenarios, objectives, scorecards] = await Promise.all([
    dal.projects.list(),
    dal.ideas.list(),
    dal.portfolio.get(),
    dal.gateReviews.list(),
    dal.postLaunchReviews.list(),
    dal.scenarios.list(),
    dal.objectives.list(),
    dal.scorecards.list(),
  ]);
  const lists = [projects, ideas, gateReviews, postLaunchReviews, scenarios, objectives, scorecards];
  if (!portfolio && lists.every((records) => records.length === 0)) return undefined;
  // What a deleted project left behind shows nowhere, and a replace refuses it.
  const { data: snapshot } = withoutOrphans({
    projects,
    ideas,
    portfolio: portfolio ?? makeEmptyPortfolio(DEFAULT_PORTFOLIO_SETTINGS),
    gateReviews,
    postLaunchReviews,
    scenarios,
    objectives,
    scorecards,
  });
  const browserData: PreviousData['browserData'] = {};
  for (const key of BROWSER_DATA_KEYS) {
    const value = window.localStorage.getItem(key);
    if (value !== null) browserData[key] = value;
  }
  return { replacedBy, replacedAt: new Date().toISOString(), snapshot, browserData };
}

/** Only measures room, and is gone again at once. */
const ROOM_PROBE_KEY = `${PREVIOUS_DATA_KEY}-room`;

/** Whether this browser has room for the data a replace brings and a copy of what it takes away. DB mode always has. */
export function hasRoomForCopy(next: unknown): boolean {
  if (isAuthEnabled()) return true;
  const length = (key: string) => window.localStorage.getItem(key)?.length ?? 0;
  const stored = SHARED_DATA_KEYS.reduce((sum, key) => sum + length(key), 0);
  // The copy is what is stored now, with a line about it; the copy it replaces makes room.
  const needed = JSON.stringify(next).length + 1_000 - length(PREVIOUS_DATA_KEY);
  if (needed <= 0 || stored === 0) return true;
  try {
    window.localStorage.setItem(ROOM_PROBE_KEY, ' '.repeat(needed));
    return true;
  } catch {
    // Full: that is the answer.
    return false;
  } finally {
    window.localStorage.removeItem(ROOM_PROBE_KEY);
  }
}
