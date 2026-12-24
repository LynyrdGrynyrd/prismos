/**
 * The header a project save carries in DB mode: the `updatedAt` of the stored copy the edit was
 * made from. The route answers 409 when the stored record has changed since (D-05), and 428 when
 * the header is missing.
 */
export const BASE_VERSION_HEADER = 'x-prismos-base-version';
