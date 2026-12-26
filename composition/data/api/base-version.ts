/**
 * The header a save carries in DB mode: the `updatedAt` of the stored copy the edit was made from.
 * The route answers 409 when the stored record has changed since, and 428 when the header is
 * missing. Scenarios, post-launch reviews and a gate review's notes go without: the last save wins.
 */
export const BASE_VERSION_HEADER = 'x-prismos-base-version';

/** The header a list answer carries: how many stored records it leaves out because they could not be read. */
export const UNREAD_HEADER = 'x-prismos-unread-records';

/** The header a replace of all data carries: every kind's version, as `/api/dal/versions` gave them before the copy for Undo was read. */
export const READ_VERSIONS_HEADER = 'x-prismos-read-versions';
