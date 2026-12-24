import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { getStorageFailures, localStorageDAL, resetStorageFailuresForTests } from '../dal-client';

const PROJECTS_KEY = 'prismos-prism-projects';
const ARCHIVED_AT = '2025-09-08T12:00:00Z';

describe('localStorage: projects that kept their kill date in archivedAt in an older version', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('give a killed project its killedAt, and only a killed one', async () => {
    window.localStorage.setItem(
      PROJECTS_KEY,
      JSON.stringify([
        { ...makeProject({ id: 'killed-legacy', status: 'killed' }), archivedAt: ARCHIVED_AT },
        { ...makeProject({ id: 'killed-dated', status: 'killed', killedAt: '2025-10-01T00:00:00Z' }), archivedAt: ARCHIVED_AT },
        { ...makeProject({ id: 'completed-legacy', status: 'completed' }), archivedAt: ARCHIVED_AT },
      ]),
    );

    const [killedLegacy, killedDated, completedLegacy] = await localStorageDAL.projects.list();

    expect(killedLegacy).toMatchObject({ id: 'killed-legacy', killedAt: ARCHIVED_AT });
    expect(killedDated).toMatchObject({ id: 'killed-dated', killedAt: '2025-10-01T00:00:00Z' });
    expect(completedLegacy).toMatchObject({ id: 'completed-legacy' });
    expect(completedLegacy).not.toHaveProperty('killedAt');
    for (const project of [killedLegacy, killedDated, completedLegacy]) expect(project).not.toHaveProperty('archivedAt');
    expect(getStorageFailures()).toEqual([]);
  });
});
