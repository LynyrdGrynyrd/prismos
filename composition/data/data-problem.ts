import { useStore } from '@/composition/store';
import { STORAGE_KEYS } from '@/platform/storage/client-storage';
import { getPageOutdated, getStorageCleared, getStorageFailures } from './dal-client';
import { listOfLabels } from './shared-data';

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Why what is on screen is not all there is, or null: a read failed, or a stored key could not be
 * read. An export would be short and a replace would delete what nobody saw, so both wait.
 */
export function dataProblem(): string | null {
  // It read the data without the fields it does not know.
  if (getPageOutdated()) return 'A newer version of PrismOS has saved your data. Reload this page to update it.';
  const { loadFailures } = useStore.getState();
  if (loadFailures.length > 0) return `${capitalized(listOfLabels(loadFailures))} could not be loaded. Try again first.`;
  const unread = getStorageFailures().map(({ key }) => key);
  if (unread.length === 0) return null;
  const kinds = (Object.keys(STORAGE_KEYS) as (keyof typeof STORAGE_KEYS)[]).filter((kind) => unread.includes(STORAGE_KEYS[kind]));
  return `Saved ${listOfLabels(kinds)} could not be read. Download or reset them first.`;
}

/** Why the shared data cannot be replaced now, or null. An export still works once the browser's saved data is gone; a replace would drop the only copy. */
export function replaceProblem(): string | null {
  if (getStorageCleared()) return "This browser's saved data was cleared. Save this page's data again first.";
  return dataProblem();
}
