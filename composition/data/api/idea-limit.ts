import { TooManyToday } from './refused-write';

/** How many ideas a member who may only submit them can send in a day, by hand and by agent, so no account can fill the disk. */
const IDEAS_A_DAY = 50;
const DAY_MS = 24 * 60 * 60 * 1000;
/** When each account's ideas of the last day came in: this server's own count, which a restart clears. */
const submitted = new Map<string, number[]>();

/** Counts one more idea of a member's day; a 429 past the last one. */
export function countIdea(userId: string): void {
  const now = Date.now();
  const today = (submitted.get(userId) ?? []).filter((at) => now - at < DAY_MS);
  const [earliest] = today.slice(-IDEAS_A_DAY);
  if (today.length >= IDEAS_A_DAY && earliest !== undefined) throw new TooManyToday(`No more than ${IDEAS_A_DAY} ideas a day`, earliest);
  submitted.set(userId, [...today, now]);
}
