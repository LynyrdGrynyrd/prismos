import { toast } from 'sonner';
import type { StoreApi } from 'zustand';
import type { DataAccessLayer } from '@/composition/data/dal';
import type { SharedData } from '@/composition/data/shared-data';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { DalHttpError, OutdatedPageError, StorageClearedError, StorageFullError, getDAL, tryGetDAL } from './dal-provider';
import type { AppStore } from './index';

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

const loading = new Map<SharedData, Promise<void>>();
/** How each kind loaded so far goes into the store. */
const shows = new Map<SharedData, (value: unknown) => void>();

/** The kinds this page has loaded: in DB mode each screen loads what it shows. */
export const loadedKinds = (): SharedData[] => [...shows.keys()];
/** Puts a kind read outside `loadShared` in the store, as its load did. */
export const showKind = (kind: SharedData, value: unknown): void => shows.get(kind)?.(value);

/**
 * The one way slices load shared data. A read that fails leaves the store as it was and puts its
 * kind in `loadFailures`, so no screen takes it for "nothing here" and no save writes defaults over
 * it; the next read that works takes the kind out again. A call during a load waits for that load.
 */
export function loadShared<T>(
  set: StoreApi<AppStore>['setState'],
  kind: SharedData,
  read: (dal: DataAccessLayer) => Promise<T>,
  keep: (value: T) => Partial<AppStore>,
): Promise<void> {
  const running = loading.get(kind);
  if (running) return running;
  const show = (value: T) => set((state) => ({ ...keep(value), loadFailures: state.loadFailures.filter((failed) => failed !== kind) }));
  const load = (async () => {
    try {
      show(await read(getDAL()));
      // The DAL reads a kind as one type, whoever asks.
      shows.set(kind, (value) => show(value as T));
    } catch (error) {
      console.error(`Loading ${kind} failed.`, error);
      set((state) => ({ loadFailures: [...state.loadFailures.filter((failed) => failed !== kind), kind] }));
    }
  })().finally(() => loading.delete(kind));
  loading.set(kind, load);
  return load;
}

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the screen shows after a refused save: the stored copy again, a refused delete's record back in its place, or the change still ('kept'). */
type ShownAfter = 'undone' | 'back' | 'kept';

/** Why a save was refused, for a toast or the form that keeps the text. `name` is how a sentence names the record ("“Base case”", "the Gate 3 review"). */
export function refusalText(error: unknown, name: string, now: ShownAfter): string {
  const outcome = { undone: ', so the change was undone.', back: ', so it is back.', kept: '.' }[now];
  if (error instanceof StorageClearedError) return `${capitalized(name)} was not saved: this browser's saved data was cleared.`;
  if (error instanceof OutdatedPageError) return `${capitalized(name)} was not saved: a newer version of PrismOS has saved your data. Reload this page to update it.`;
  switch (error instanceof DalHttpError ? error.status : undefined) {
    case 409:
      return `Someone else changed ${name}, so your change was not saved. Their version is shown.`;
    case 404:
      return `${capitalized(name)} was deleted, so your change was not saved.`;
    case 401:
      return `You were signed out, so ${name} was not saved${now === 'kept' ? '.' : ' and the change was undone.'}`;
    case 403:
      return `Your role cannot change ${name}${outcome}`;
  }
  let full = '';
  if (error instanceof StorageFullError) {
    full = " This browser's storage is full.";
    if (error.keepsCopy) full += ' To make room, delete the copy under Previous Data in Settings, Data Management.';
  }
  // What fetch throws when no answer came at all.
  if (isAuthEnabled() && error instanceof TypeError) full = ' The server could not be reached.';
  return `${capitalized(name)} could not be ${now === 'back' ? 'deleted' : 'saved'}${outcome}${full}`;
}

/** Says why a save was refused. */
export function reportRefusedSave(error: unknown, name: string, now: ShownAfter): void {
  console.error('DAL write failed:', error);
  const text = refusalText(error, name, now);
  if (error instanceof DalHttpError && error.status === 401) {
    // A full page load: the signed-out store goes with it.
    const signIn = signInUrlForHere();
    toast.error(text, { action: { label: 'Sign in', onClick: () => window.location.assign(signIn) } });
  } else {
    toast.error(text);
  }
}

/** Saves handed to the DAL that have no answer yet, those waiting behind another included. */
const inFlight = new Set<Promise<unknown>>();

export function trackSave<T>(save: Promise<T>): Promise<T> {
  inFlight.add(save);
  const done = () => inFlight.delete(save);
  save.then(done, done);
  return save;
}

export function savesInFlight(): boolean {
  return inFlight.size > 0;
}

/** Whether a save or a load has no answer yet. */
export const isSettling = (): boolean => inFlight.size > 0 || loading.size > 0;

/** Resolves once every save has its answer, so a read that follows cannot bring back an older copy than the screen's. */
export async function savesSettled(): Promise<void> {
  while (inFlight.size > 0) await Promise.allSettled(inFlight);
}

export interface RecordWriter<T> {
  /** Notes records as the DAL stores them; a slice calls it with each load. */
  remember(records: readonly T[]): void;
  /** Notes one record that another write stored. */
  note(record: T): void;
  /** Saves a record the store already shows; resolves to whether it was stored. */
  save(record: T, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean>;
  /** Deletes a record the store no longer shows; resolves to whether it is gone. */
  remove(record: T, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean>;
}

/**
 * The one way slices save records other than projects. The store shows a change at once; one the
 * DAL refuses is reported and taken back, so nothing stays on screen that is not stored. One
 * record's writes go in order, and those waiting behind a refused one are dropped with it: they
 * were made on top of it. Saves nothing when no DAL is set (unit tests that don't exercise it).
 */
export function recordWriter<T extends { id: string }>({
  name,
  putBack,
  reload,
}: {
  /** How a sentence names the record. */
  name: (record: T) => string;
  /** Shows the stored copy again, or drops a record that is not stored. */
  putBack: (id: string, stored: T | undefined) => void;
  /** Loads the slice's records, to show what someone else saved. */
  reload: () => Promise<void>;
}): RecordWriter<T> {
  const stored = new Map<string, T>();
  const writing = new Map<string, Promise<boolean>>();

  async function attempt(dal: DataAccessLayer, record: T, next: T | undefined, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean> {
    try {
      await write(dal);
      if (next) stored.set(record.id, next);
      else stored.delete(record.id);
      return true;
    } catch (error) {
      const status = error instanceof DalHttpError ? error.status : undefined;
      if (status === 409) {
        await reload();
      } else if (!(error instanceof StorageClearedError)) {
        if (status === 404) stored.delete(record.id);
        putBack(record.id, stored.get(record.id));
      }
      const kept = stored.get(record.id);
      reportRefusedSave(error, name(kept ?? record), next === undefined ? 'back' : kept ? 'undone' : 'kept');
      return false;
    }
  }

  function inOrder(record: T, next: T | undefined, write: (dal: DataAccessLayer) => Promise<unknown>): Promise<boolean> {
    const dal = tryGetDAL();
    if (!dal) return Promise.resolve(true);
    const previous = writing.get(record.id);
    const turn = trackSave(previous ? previous.then((saved) => saved && attempt(dal, record, next, write)) : attempt(dal, record, next, write));
    writing.set(record.id, turn);
    void turn.finally(() => {
      if (writing.get(record.id) === turn) writing.delete(record.id);
    });
    return turn;
  }

  return {
    remember: (records) => {
      stored.clear();
      for (const record of records) stored.set(record.id, record);
    },
    note: (record) => {
      stored.set(record.id, record);
    },
    save: (record, write) => inOrder(record, record, write),
    remove: (record, write) => inOrder(record, undefined, write),
  };
}

/** `records` with one put back as stored: in its place, at the end when the change removed it, or out when it is not stored. */
export function withStored<T extends { id: string }>(records: readonly T[], id: string, stored: T | undefined): T[] {
  if (!stored) return records.filter((record) => record.id !== id);
  return records.some((record) => record.id === id) ? records.map((record) => (record.id === id ? stored : record)) : [...records, stored];
}
