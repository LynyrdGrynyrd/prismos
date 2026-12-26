/**
 * A write the server DAL turned down, with the HTTP status its route answers: 400 a record that
 * cannot be stored, 403 not this person's to change, 404 not stored, 409 changed since it was read,
 * 429 as many as one member may send in a day (`TooManyToday`).
 */
export class RefusedWrite extends Error {
  readonly status: 400 | 403 | 404 | 409 | 429;
  /** On a 409, the stored record, which the answer carries. */
  readonly current?: unknown;

  constructor(status: 400 | 403 | 404 | 409 | 429, message: string, current?: unknown) {
    super(message);
    this.name = 'RefusedWrite';
    this.status = status;
    if (current !== undefined) this.current = current;
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** A write past a day's limit: there is room for another once `earliest` (epoch ms), the first of those that fill it, is a day old. */
export class TooManyToday extends RefusedWrite {
  /** Seconds, for Retry-After. */
  readonly retryAfter: number;

  constructor(message: string, earliest: number) {
    super(429, message);
    this.retryAfter = Math.max(1, Math.ceil((earliest + DAY_MS - Date.now()) / 1000));
  }
}
