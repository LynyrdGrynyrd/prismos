import type { SharedData } from './shared-data';

/** Records the server holds and could not read, of one kind: the list the page shows is short by that many. */
export interface UnreadRecords {
  kind: SharedData;
  unread: number;
  total: number;
}

let unreadRecords: readonly UnreadRecords[] = [];
const listeners = new Set<() => void>();

/** Notes what a list the server answered with leaves out (DB mode). */
export function noteUnreadRecords(kind: SharedData, unread: number, total: number): void {
  const others = unreadRecords.filter((entry) => entry.kind !== kind);
  if (unread === 0 && others.length === unreadRecords.length) return;
  unreadRecords = unread === 0 ? others : [...others, { kind, unread, total }];
  for (const listener of listeners) listener();
}

/** One array that changes only when the counts do (useSyncExternalStore). */
export function getUnreadRecords(): readonly UnreadRecords[] {
  return unreadRecords;
}

export function subscribeUnreadRecords(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
