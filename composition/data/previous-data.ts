import * as z from '@/shared/lib/zod';
import { DEFAULT_PORTFOLIO_SETTINGS, makeEmptyPortfolio } from '@/modules/portfolio/model/prism-portfolio';
import { useStore } from '@/composition/store';
import { getDAL } from '@/composition/store/dal-provider';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { isWebKit } from '@/platform/runtime/web-kit';
import { BROWSER_DATA_KEYS, PREVIOUS_DATA_KEY, SHARED_DATA_KEYS } from '@/platform/storage/client-storage';
import { ProjectWriteSchema } from './project-write';
import { SnapshotRecordsSchema, withoutOrphans } from './replace-all-snapshot';

/**
 * What the last import, sample data, Start Fresh or Clear All replaced: one copy, until the next
 * replace or CSV update. In localStorage mode it is stored beside the data, in the same write, so it survives a
 * reload; in DB mode it is in the tab's sessionStorage until the tab closes or its member signs out.
 */
const PreviousDataSchema = z.object({
  /** What took its place, as the user knows it: a file name, a sample set, "Clear All Data". */
  replacedBy: z.string(),
  /** ISO 8601. */
  replacedAt: z.string(),
  /** DB mode: the account it was kept for. Another member who signs in in the same tab never sees it. */
  member: z.string().exactOptional(),
  snapshot: SnapshotRecordsSchema,
  /** The per-browser values that went with it (`BROWSER_DATA_KEYS`). */
  browserData: z.partialRecord(z.enum(BROWSER_DATA_KEYS), z.string()),
});

export type PreviousData = z.output<typeof PreviousDataSchema>;

/** What the last CSV update changed: the writes that put those projects back, and nothing else. */
const PreviousUpdateSchema = PreviousDataSchema.pick({ replacedBy: true, replacedAt: true, member: true }).extend({ writes: z.array(ProjectWriteSchema) });

export type PreviousUpdate = z.output<typeof PreviousUpdateSchema>;

/** DB mode's copy, when it does not fit in the tab's storage: this page holds it until a reload. */
let held: PreviousData | PreviousUpdate | null = null;
const listeners = new Set<() => void>();

/** What Settings shows of the copy. */
interface PreviousDataInfo {
  replacedBy: string;
  replacedAt: string;
  projects: number;
  /** A CSV update's copy: only the projects it changed. */
  isUpdate: boolean;
  /** Only this page holds it. */
  untilReload: boolean;
}
/** Read once per member, since the copy can be megabytes: `info` is null when there is no copy, `shown` undefined until it is read. */
let shown: { member: string | undefined; info: PreviousDataInfo | null } | undefined;

const signedIn = (): string | undefined => useStore.getState().viewer?.id;
const storage = (): Storage => (isAuthEnabled() ? window.sessionStorage : window.localStorage);

function changed(): void {
  shown = undefined;
  for (const listener of listeners) listener();
}

/** The copy, or null when there is none (one that no longer reads counts as none, and so does another member's). */
export function readPreviousData(): PreviousData | PreviousUpdate | null {
  const previous = held ?? readStored();
  return previous?.member === signedIn() ? previous : null;
}

function readStored(): PreviousData | PreviousUpdate | null {
  const raw = storage().getItem(PREVIOUS_DATA_KEY);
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
  return { replacedBy: previous.replacedBy, replacedAt: previous.replacedAt, projects, isUpdate, untilReload: held !== null };
}

export function getPreviousDataInfo(): PreviousDataInfo | null {
  const member = signedIn();
  if (!shown || shown.member !== member) {
    const previous = readPreviousData();
    shown = { member, info: previous && infoOf(previous) };
  }
  return shown.info;
}

/** For useSyncExternalStore; also hears another tab replace the copy, and another member sign in. */
export function subscribePreviousData(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PREVIOUS_DATA_KEY || event.key === null) changed();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  const stopStore = useStore.subscribe(listener);
  return () => {
    stopStore();
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * Call it after a replace or an update, with the copy that is now the one kept. localStorage mode has
 * stored it with the data; in DB mode it is stored here. Tells the screens.
 */
export function previousDataReplaced(previous: PreviousData | PreviousUpdate | undefined): void {
  if (isAuthEnabled()) {
    // The older copy first: it makes room, and must not come back when there is none.
    dropCopy();
    if (previous) keepInTab(previous);
  }
  changed();
}

function keepInTab(previous: PreviousData | PreviousUpdate): void {
  const member = signedIn();
  const copy = member === undefined ? previous : { ...previous, member };
  try {
    window.sessionStorage.setItem(PREVIOUS_DATA_KEY, JSON.stringify(copy));
  } catch {
    // No room in the tab: Settings says that a reload deletes this one.
    held = copy;
  }
}

function dropCopy(): void {
  held = null;
  storage().removeItem(PREVIOUS_DATA_KEY);
}

/** Deletes the copy for good. */
export function deletePreviousData(): void {
  dropCopy();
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

/**
 * WebKit counts a stored text at 2 bytes a character once one of them is past U+00FF ("≥", "’"), else at 1.
 * The other browsers count characters. The probe is all spaces, 1 either way.
 *
 * @see https://github.com/WebKit/WebKit/blob/main/Source/WebCore/storage/StorageMap.cpp
 */
const WIDE = /[\u0100-\uffff]/;

/** Whether this browser has room for the data a replace brings and a copy of what it takes away. DB mode always has. */
export function hasRoomForCopy(next: unknown): boolean {
  if (isAuthEnabled()) return true;
  const read = (key: string) => window.localStorage.getItem(key) ?? '';
  const stored = SHARED_DATA_KEYS.map(read);
  const storedLength = stored.reduce((sum, text) => sum + text.length, 0);
  if (storedLength === 0) return true;
  const text = JSON.stringify(next);
  const webKit = isWebKit();
  const size = (value: string) => value.length * (webKit && WIDE.test(value) ? 2 : 1);
  // The copy is one text, so one wide character anywhere widens all of it.
  const width = webKit && [text, ...stored].some((value) => WIDE.test(value)) ? 2 : 1;
  // The copy is what is stored now, with a line about it; what is stored, and the copy it replaces, make room.
  const needed = width * (text.length + storedLength + 1_000) - stored.reduce((sum, value) => sum + size(value), 0) - size(read(PREVIOUS_DATA_KEY));
  if (needed <= 0) return true;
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
