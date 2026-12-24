import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { getStorageFailures, localStorageDAL, resetStorageFailuresForTests } from '../dal-client';

const [materials] = DEMO_SETS;
const [projectA, projectB] = materials.projects;
if (!projectA || !projectB) throw new Error('legacy decision tests need two demo projects');

const PROJECTS_KEY = 'prismos-prism-projects';
const GATE_REVIEWS_KEY = 'prismos-gate-reviews';

const LEGACY_DECISION = {
  id: 'gd-a-g3',
  projectId: projectA.id,
  gate: 3,
  date: '2025-12-10',
  decision: 'go',
  mustMeetCriteria: [{ criterion: 'Glow-wire passed', met: true }],
  shouldMeetCriteria: [],
  resourcesCommitted: true,
  committedFTEs: 3,
  notes: 'Go to development.',
};
const REVIEW_ID = `gr-legacy-${projectA.id}-gd-a-g3`;

/** Projects as a browser stored them in an older version: A with one decision, B with none. */
function storeLegacyProjects(decisions: unknown[] = [LEGACY_DECISION]): void {
  window.localStorage.setItem(
    PROJECTS_KEY,
    JSON.stringify([{ ...projectA, gateDecisions: decisions }, { ...projectB, gateDecisions: [] }]),
  );
}

const storedProjects = (): Record<string, unknown>[] => JSON.parse(window.localStorage.getItem(PROJECTS_KEY) ?? '[]');

describe('localStorage: gate decisions stored inside projects in an older version', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('become gate reviews on the first read, and leave the projects', async () => {
    storeLegacyProjects();

    const reviews = await localStorageDAL.gateReviews.list();

    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({
      id: REVIEW_ID,
      projectId: projectA.id,
      gateNumber: 3,
      decision: 'go',
      rationale: 'Go to development.',
      mustMeet: [{ criterion: 'Glow-wire passed', met: true }],
      committedFtes: 3,
    });
    expect(storedProjects().every((project) => !('gateDecisions' in project))).toBe(true);
    expect(storedProjects()).toHaveLength(2);
  });

  it('survive a project save that comes before any review is read', async () => {
    storeLegacyProjects();

    const [first] = await localStorageDAL.projects.list();
    await localStorageDAL.projects.update(first!.id, { ...first!, name: 'Renamed' });

    expect(JSON.parse(window.localStorage.getItem(GATE_REVIEWS_KEY) ?? '[]')).toEqual([
      expect.objectContaining({ id: REVIEW_ID }),
    ]);
  });

  it('are not added twice when a review with the same id is already stored', async () => {
    storeLegacyProjects();
    const [review] = await localStorageDAL.gateReviews.list();
    storeLegacyProjects();

    expect(await localStorageDAL.gateReviews.list()).toEqual([review]);
  });

  it('block project saves when they cannot be read, so nothing overwrites them', async () => {
    storeLegacyProjects([{ id: 'broken', gate: 9 }]);
    const raw = window.localStorage.getItem(PROJECTS_KEY);

    expect(await localStorageDAL.projects.list()).toHaveLength(2);
    expect(getStorageFailures().map((failure) => failure.key)).toEqual([PROJECTS_KEY]);
    await expect(localStorageDAL.projects.create(projectA)).rejects.toThrow(/could not be read/);
    expect(window.localStorage.getItem(PROJECTS_KEY)).toBe(raw);
  });

  it('block project saves while the reviews they would join cannot be read', async () => {
    storeLegacyProjects();
    window.localStorage.setItem(GATE_REVIEWS_KEY, '[{"id":');
    const raw = window.localStorage.getItem(PROJECTS_KEY);

    await localStorageDAL.projects.list();

    expect(getStorageFailures().map((failure) => failure.key).sort()).toEqual([GATE_REVIEWS_KEY, PROJECTS_KEY]);
    expect(window.localStorage.getItem(PROJECTS_KEY)).toBe(raw);
  });
});
