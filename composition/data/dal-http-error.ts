import type { PrismProject } from '@/modules/projects/model/prism-project';

/**
 * A DAL API answer that was not OK: its `status` (401 signed out, 403 refused, 409 changed
 * elsewhere) and, on a 409, the stored project the server sent back, as `current` (D-05).
 */
export class DalHttpError extends Error {
  readonly status: number;
  readonly current?: PrismProject;

  constructor(message: string, status: number, current?: PrismProject) {
    super(message);
    this.name = 'DalHttpError';
    this.status = status;
    if (current) this.current = current;
  }
}
