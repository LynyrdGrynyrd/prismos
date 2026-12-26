'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWatch, type FieldValues, type Path, type PathValue, type UseFormReturn } from 'react-hook-form';
import { useStore } from '@/composition/store';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { flushQueuedPrismProjectWrites, onProjectSaveRefused } from '@/modules/projects/state';
import { useUnloadWarning } from '@/shared/hooks/use-unload-warning';

/**
 * Typing rests this long before it is saved: for a team, long enough to share a request. In the browser
 * the last words must not wait for the page to close, since Firefox can cut that save off.
 */
const TEAM_REST_MS = 600;
const BROWSER_REST_MS = 150;
/** A failed save is tried again after 2 s, then 4, 8 and so on, up to a minute. */
const RETRY_FIRST_MS = 2_000;
const RETRY_MAX_MS = 60_000;

type Field<T> = keyof T & string;
/** A card's text with every field present, blank where there is none. */
type CardText<T> = Record<Field<T>, string>;
/** Someone else's text by field, where it and what was typed here both changed. */
type TheirText<T> = Partial<CardText<T>>;

/** Text waiting for a choice when its card left the page, by project and field, so coming back finds both. */
const unresolved = new Map<string, Record<'draft' | 'theirs' | 'clash', Record<string, string>>>();

/** That text is stored nowhere, so the browser asks before it goes. A project deleted since has no card left to choose in. */
function askForUnresolved(event: BeforeUnloadEvent): void {
  const { prismProjects } = useStore.getState();
  if ([...unresolved.keys()].some((key) => prismProjects.some(({ id }) => key.startsWith(`${id}/`)))) event.preventDefault();
}

export interface Autosave<T> {
  /** What is on screen. */
  draft: CardText<T>;
  /** Fields waiting for a choice between the two texts; autosave is off while there are any. */
  clash: TheirText<T>;
  /** The last save failed, and another try is coming. */
  retrying: boolean;
  keepMine: (field: Field<T>) => void;
  takeTheirs: (field: Field<T>) => void;
  /** Save now, as before a download. */
  flush: () => void;
}

/**
 * Saves a project's text card (its brief or its charter) as it is typed. The text stays on screen when a
 * save is refused. If someone else changed the project, their text is merged in by field: one only they
 * changed takes theirs, one only this card changed is saved on top, and one both changed stops the
 * autosave until the user chooses. Any other failure is tried again at a slowing pace.
 *
 * `empty` holds every field of the card, blank; keep it outside the component.
 */
export function useAutosave<T extends FieldValues>({
  projectId,
  field,
  form,
  empty,
  stored,
}: {
  projectId: string;
  field: 'canvas' | 'charter';
  form: UseFormReturn<T>;
  empty: CardText<T>;
  stored: T | undefined;
}): Autosave<T> {
  const updatePrismProject = useStore((state) => state.updatePrismProject);
  const fields = useMemo(() => Object.keys(empty) as Field<T>[], [empty]);
  const key = `${projectId}/${field}`;
  const whole = useCallback((text: object | undefined): CardText<T> => ({ ...empty, ...text }), [empty]);
  const same = useCallback((a: CardText<T>, b: CardText<T>) => fields.every((name) => a[name] === b[name]), [fields]);

  const watched = useWatch({ control: form.control });
  const draft = useMemo(() => whole(watched), [watched, whole]);

  // A choice left open when the card was last on the page.
  const [left] = useState(() => unresolved.get(key));
  /** The text the store holds, as this card last saved it or took it in. */
  const saved = useRef((left?.theirs as CardText<T> | undefined) ?? whole(stored));
  const typed = useRef(draft);
  const [clash, setClash] = useState<TheirText<T>>((left?.clash as TheirText<T> | undefined) ?? {});
  const clashing = useRef(clash);
  const [retrying, setRetrying] = useState(false);
  const attempts = useRef(0);
  const retryTimer = useRef<number | null>(null);

  useEffect(() => {
    typed.current = draft;
  }, [draft]);

  const setText = useCallback(
    (name: Field<T>, text: string) => form.setValue(name as Path<T>, text as PathValue<T, Path<T>>),
    [form],
  );
  const setClashing = useCallback((next: TheirText<T>) => {
    clashing.current = next;
    setClash(next);
  }, []);

  /** Bring in text someone else stored, given the text both sides started from. */
  const takeIn = useCallback(
    (from: CardText<T>, theirs: CardText<T>) => {
      const mine = { ...typed.current };
      const next = { ...clashing.current };
      for (const name of fields) {
        if (mine[name] === theirs[name]) delete next[name];
        else if (name in next) next[name] = theirs[name];
        else if (mine[name] === from[name]) mine[name] = theirs[name];
        else if (theirs[name] !== from[name]) next[name] = theirs[name];
      }
      for (const name of fields) if (mine[name] !== typed.current[name]) setText(name, mine[name]);
      typed.current = mine;
      saved.current = theirs;
      setClashing(next);
    },
    [fields, setClashing, setText],
  );

  const send = useCallback(() => {
    if (Object.keys(clashing.current).length > 0 || same(typed.current, saved.current)) return false;
    saved.current = typed.current;
    updatePrismProject(projectId, { [field]: typed.current });
    return true;
  }, [field, projectId, same, updatePrismProject]);

  const flush = useCallback(() => {
    if (send()) void flushQueuedPrismProjectWrites();
  }, [send]);

  const stopRetrying = useCallback(() => {
    if (retryTimer.current !== null) window.clearTimeout(retryTimer.current);
    retryTimer.current = null;
    attempts.current = 0;
    setRetrying(false);
  }, []);

  const retryLater = useCallback(() => {
    if (retryTimer.current !== null) window.clearTimeout(retryTimer.current);
    setRetrying(true);
    retryTimer.current = window.setTimeout(
      () => {
        retryTimer.current = null;
        send();
        void flushQueuedPrismProjectWrites().then(() => {
          // A refusal has set the next try by now.
          if (retryTimer.current === null) stopRetrying();
        });
      },
      Math.min(RETRY_FIRST_MS * 2 ** attempts.current, RETRY_MAX_MS),
    );
    attempts.current += 1;
  }, [send, stopRetrying]);

  useEffect(
    () =>
      onProjectSaveRefused(projectId, ({ before, theirs, status }) => {
        const from = whole(before[field]);
        if (same(typed.current, from)) return null;
        if (theirs) takeIn(from, whole(theirs[field]));
        else saved.current = from;

        const first = attempts.current === 0;
        if (Object.keys(clashing.current).length > 0) stopRetrying();
        else retryLater();
        // Signed out, or no longer allowed: the queue's message says why, and what to do, once.
        return first && (status === 401 || status === 403) ? null : field;
      }),
    [field, projectId, retryLater, same, stopRetrying, takeIn, whole],
  );

  // Before the comparison below, so text left waiting for a choice is back first.
  useEffect(() => {
    unresolved.delete(key);
    if (unresolved.size === 0) window.removeEventListener('beforeunload', askForUnresolved);
    if (left) {
      typed.current = left.draft as CardText<T>;
      for (const name of fields) setText(name, typed.current[name]);
    }
    return () => {
      if (retryTimer.current !== null) window.clearTimeout(retryTimer.current);
      retryTimer.current = null;
      if (Object.keys(clashing.current).length > 0) {
        unresolved.set(key, { draft: typed.current, theirs: saved.current, clash: clashing.current as Record<string, string> });
        window.addEventListener('beforeunload', askForUnresolved);
      }
      flush();
    };
  }, [fields, flush, key, left, setText]);

  // The stored text changed and this card didn't do it: an import, an undo, another tab.
  useEffect(() => {
    const now = whole(stored);
    if (!same(now, saved.current)) takeIn(saved.current, now);
  }, [same, stored, takeIn, whole]);

  useEffect(() => {
    // While a save is failing, the next try takes the newest text along.
    if (retrying || Object.keys(clash).length > 0 || same(draft, saved.current)) return;
    const timer = window.setTimeout(send, isAuthEnabled() ? TEAM_REST_MS : BROWSER_REST_MS);
    return () => window.clearTimeout(timer);
  }, [clash, draft, retrying, same, send]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    // Capture, so the last words are on their way before the save queue looks for saves without an answer.
    window.addEventListener('beforeunload', flush, true);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flush, true);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [flush]);

  // Text that waits for a choice or for another try is stored nowhere yet.
  useUnloadWarning(retrying || Object.keys(clash).length > 0);

  const settle = (name: Field<T>) => {
    const { [name]: _settled, ...rest } = clashing.current;
    setClashing(rest as TheirText<T>);
    form.setFocus(name as Path<T>);
  };

  return {
    draft,
    clash,
    retrying,
    keepMine: settle,
    takeTheirs: (name) => {
      const theirs = clashing.current[name];
      if (theirs !== undefined) setText(name, theirs);
      settle(name);
    },
    flush,
  };
}
