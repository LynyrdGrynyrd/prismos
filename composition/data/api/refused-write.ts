/**
 * A write the server DAL turned down, with the HTTP status its route answers: 400 a record that
 * cannot be stored, 403 not this person's to change, 404 not stored, 409 changed since it was read,
 * 429 as many as one member may send in a day.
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
