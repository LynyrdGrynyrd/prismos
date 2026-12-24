import type { PrismProject } from '@/modules/projects/model/prism-project';

/**
 * A write or read the data layer refused, by HTTP `status`: 401 signed out, 403 refused, 404 the
 * record is gone, 409 changed since this page read it, with the stored project as `current` and any
 * record's stored `updatedAt` as `currentVersion`. The
 * API adapter takes the status from the server; the localStorage adapter throws the same 404 and 409.
 */
export class DalHttpError extends Error {
  readonly status: number;
  readonly current?: PrismProject;
  readonly currentVersion?: string;

  constructor(message: string, status: number, current?: PrismProject, currentVersion?: string) {
    super(message);
    this.name = 'DalHttpError';
    this.status = status;
    if (current) this.current = current;
    if (currentVersion !== undefined) this.currentVersion = currentVersion;
  }
}

/** This browser's saved data was removed while the page was open: the page holds the only copy, so nothing is written over the gap. */
export class StorageClearedError extends Error {
  constructor() {
    super("This browser's saved data was cleared while the page was open.");
    this.name = 'StorageClearedError';
  }
}

/** A newer build of the app has saved this browser's data. This page would drop the fields it does not know, so it saves nothing. */
export class OutdatedPageError extends Error {
  constructor() {
    super('This page is an older version of PrismOS than the one that saved the data.');
    this.name = 'OutdatedPageError';
  }
}

/** This browser has no room for the save. `keepsCopy`: part of what fills it is the copy of what the last replace took away. */
export class StorageFullError extends Error {
  readonly keepsCopy: boolean;

  constructor(keepsCopy: boolean, cause: unknown) {
    super("This browser's storage is full.", { cause });
    this.name = 'StorageFullError';
    this.keepsCopy = keepsCopy;
  }
}
