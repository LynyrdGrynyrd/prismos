'use client';

import { getDAL } from '@/composition/store/dal-provider';
import { BROWSER_DATA_KEYS } from '@/platform/storage/client-storage';
import { currentData, previousDataReplaced, type PreviousData } from './previous-data';
import { ReplaceAllSnapshotSchema, type ReplaceAllSnapshotInput } from './replace-all-snapshot';

export interface ReplaceAllOptions {
  /** Keeps one copy of what is replaced, under this name, for Undo; without it the older copy goes too. */
  replacedBy?: string;
  /** Also removes the reviewer name and analytics kept in this browser. */
  forgetBrowserData?: boolean;
  /** Puts back the per-browser values a kept copy holds. */
  browserData?: PreviousData['browserData'];
}

/**
 * The one way to replace all shared data: Replace All with JSON or CSV, Load Demo, Start Fresh, Clear All
 * and Undo. The snapshot is parsed first, so a bad one changes nothing; then what is stored now is
 * read, so a failed read stops the replace; the DAL then writes it all or nothing (localStorage
 * restores its copies, DB mode runs one transaction). Resolves to whether a copy was kept.
 */
export async function replaceAll(snapshot: ReplaceAllSnapshotInput, options: ReplaceAllOptions = {}): Promise<boolean> {
  const next = ReplaceAllSnapshotSchema.parse(snapshot);
  let previous: PreviousData | undefined;
  let readAt: string | undefined;
  if (options.replacedBy !== undefined) {
    // Before the copy: what a colleague stores from here on may be missing from it, and the server then refuses the replace.
    const team = await getDAL().team?.versions();
    readAt = team && JSON.stringify(team.versions);
    previous = await currentData(options.replacedBy);
  }
  await getDAL().replaceAll(next, previous, readAt);
  previousDataReplaced(previous);
  if (options.forgetBrowserData) {
    for (const key of BROWSER_DATA_KEYS) window.localStorage.removeItem(key);
  }
  for (const [key, value] of Object.entries(options.browserData ?? {})) window.localStorage.setItem(key, value);
  return previous !== undefined;
}
