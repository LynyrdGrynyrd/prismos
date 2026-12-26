import { DalHttpError } from '@/composition/data/dal-http-error';
import type { SharedData } from '@/composition/data/shared-data';
import { useStore } from '@/composition/store';
import { getDAL } from '@/composition/store/dal-provider';
import { recordsShown } from '@/composition/store/records-shown';
import { rederivePrism } from '@/composition/store/rederive-prism';
import { isSettling, loadedKinds, showKind } from '@/composition/store/shared-records';
import { hasQueuedProjectEdits } from '@/modules/projects/state';
import { signInUrlForHere } from '@/platform/auth/sign-in-url';

const CHECK_MS = 30_000;
const CHECK_MAX_MS = 10 * 60_000;

/** An open dialog, or a form outside one that keeps what it opened with or what was typed. */
export const HALF_DONE = '[role="dialog"], [role="alertdialog"], [data-editing="true"]';

/** Whether the page has to stay as it is: something is half done, or a save or a load has no answer yet. */
const isBusy = (): boolean => document.querySelector(HALF_DONE) !== null || hasQueuedProjectEdits() || isSettling();

/** A kind's version as the page shows it, in the words of `ServerDAL.versions`. */
function shownVersion(kind: SharedData): string {
  const records = recordsShown(useStore.getState())[kind];
  const sumOfUpdates = records.reduce((sum, { updatedAt }) => sum + Date.parse(updatedAt), 0);
  return `${records.length} ${sumOfUpdates}`;
}

/**
 * Kinds whose two versions differed even right after a read, with the pair they had: the server also
 * counts a record it cannot read. Such a kind is not read again until one of the two changes.
 */
const unequal = new Map<SharedData, string>();

/**
 * Shows what colleagues stored since the page read it, all of it or none. While somebody is in the middle
 * of something the page stays as it is, versions included, so their next save is still made from the copy
 * on screen and refused when that has changed. Throws when the server gave no answer.
 */
export async function showTeamChanges(): Promise<void> {
  const { team } = getDAL();
  if (!team || isBusy()) return;
  const before = useStore.getState();
  const { viewer, versions } = await team.versions();
  const versionPair = (kind: SharedData) => `${versions[kind]} / ${shownVersion(kind)}`;
  const kinds = loadedKinds().filter((kind) => versions[kind] !== shownVersion(kind) && unequal.get(kind) !== versionPair(kind));
  // A deleted project leaves its scenarios, whose own version stays.
  if (kinds.includes('projects') && before.isScenariosHydrated && !kinds.includes('scenarios')) kinds.push('scenarios');
  const reads = await Promise.all(kinds.map(async (kind) => ({ kind, ...(await team.read(kind)) })));

  // Nothing waits from here on, so nothing comes between this line and the store. Whatever was edited,
  // saved, loaded or opened since `before` may be newer than these lists: the next check asks again.
  if (isBusy() || useStore.getState() !== before) return;
  for (const { kind, value, shown } of reads) {
    showKind(kind, value);
    shown();
    if (versions[kind] !== shownVersion(kind)) unequal.set(kind, versionPair(kind));
  }
  if (reads.length > 0) rederivePrism();
  const { id, name, role } = viewer;
  if (id !== before.viewer?.id || role !== before.viewerRole) useStore.setState({ viewer: { id, name }, viewerRole: role });
}

/**
 * DB mode: keeps an open page in step with the team. A check that fails changes nothing but the wait for the
 * next, unless the member is signed out or removed: the portfolio then leaves the screen. Returns how to stop.
 */
export function watchTeam(): () => void {
  let wait = CHECK_MS;
  let checking = false;
  let stopped = false;
  const check = async (): Promise<void> => {
    // A hidden or offline page rests; coming back starts the checks again.
    if (checking || document.visibilityState === 'hidden' || !navigator.onLine) return;
    clearTimeout(timer);
    checking = true;
    try {
      await showTeamChanges();
      wait = CHECK_MS;
    } catch (error) {
      console.warn('[watch-team] Could not check what the team changed.', error);
      // A full page load: the store goes with it. Half-done work keeps the page until it is done, and the
      // browser asks before text that is not stored is lost; for one who stays, the next check asks again.
      if (error instanceof DalHttpError && error.status === 401 && !isBusy()) window.location.replace(signInUrlForHere());
      wait = Math.min(wait * 2, CHECK_MAX_MS);
    }
    checking = false;
    if (!stopped) timer = setTimeout(run, wait);
  };
  const run = () => void check();
  let timer = setTimeout(run, wait);
  document.addEventListener('visibilitychange', run);
  window.addEventListener('online', run);
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', run);
    window.removeEventListener('online', run);
  };
}
