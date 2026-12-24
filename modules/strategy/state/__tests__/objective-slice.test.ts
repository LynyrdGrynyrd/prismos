import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { flushQueuedPrismProjectWrites, resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';
import type { Objective } from '@/modules/strategy/model';

const objective = (id: string, sortOrder: number): Objective => ({
  id,
  portfolioId: 'portfolio-1',
  title: `Objective ${id}`,
  owner: '',
  period: '2027',
  sortOrder,
  keyResults: [{ id: `${id}-kr-1`, title: 'A result', unit: '%', baseline: 0, target: 10, current: 2, dueDate: null }],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

/** Lets the fire-and-forget DAL writes settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('objective slice', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetPrismProjectWriteQueueForTests();
    setDAL(localStorageDAL);
    useStore.setState({ objectives: [], prismProjects: [] });
  });

  afterEach(() => {
    resetPrismProjectWriteQueueForTests();
    resetDALForTests();
  });

  it('loads the stored objectives in their sort order', async () => {
    await localStorageDAL.objectives.create(objective('b', 1));
    await localStorageDAL.objectives.create(objective('a', 0));

    await useStore.getState().loadObjectives();

    expect(useStore.getState().objectives.map((o) => o.id)).toEqual(['a', 'b']);
  });

  it('adds an objective and saves it', async () => {
    useStore.getState().addObjective(objective('a', 0));
    await settle();

    expect(useStore.getState().objectives.map((o) => o.id)).toEqual(['a']);
    expect(await localStorageDAL.objectives.get('a')).toEqual(objective('a', 0));
  });

  it('edits an objective in place, stamps it and saves it', async () => {
    useStore.getState().addObjective(objective('a', 0));
    useStore.getState().updateObjective('a', (draft) => {
      draft.title = 'Grow circular sales';
      draft.keyResults[0]!.current = 6;
    });
    await settle();

    const [stored] = useStore.getState().objectives;
    expect(stored?.title).toBe('Grow circular sales');
    expect(stored?.updatedAt).not.toBe('2026-12-01T00:00:00.000Z');
    expect(await localStorageDAL.objectives.get('a')).toEqual(stored);
  });

  it('unlinks a deleted objective from every project, dropping an emptied list', async () => {
    useStore.setState({
      prismProjects: [
        makeProject({ id: 'p1', okrIds: ['a', 'b'] }),
        makeProject({ id: 'p2', okrIds: ['a'] }),
        makeProject({ id: 'p3', okrIds: ['b'] }),
      ],
    });
    useStore.getState().addObjective(objective('a', 0));
    useStore.getState().addObjective(objective('b', 1));
    await settle();

    await useStore.getState().deleteObjective('a');
    await flushQueuedPrismProjectWrites();
    await settle();

    const projects = Object.fromEntries(useStore.getState().prismProjects.map((p) => [p.id, p]));
    expect(projects['p1']?.okrIds).toEqual(['b']);
    expect(projects['p2']).not.toHaveProperty('okrIds');
    expect(projects['p3']?.okrIds).toEqual(['b']);
    expect(useStore.getState().objectives.map((o) => o.id)).toEqual(['b']);
    expect(await localStorageDAL.objectives.get('a')).toBeNull();
  });

  it('takes a key result an edit removes off the projects that served it, and leaves the rest (S-07)', async () => {
    useStore.setState({
      prismProjects: [
        makeProject({ id: 'through-result', keyResultIds: ['a-kr-1'] }),
        makeProject({ id: 'named', okrIds: ['a'], keyResultIds: ['a-kr-1', 'b-kr-1'] }),
      ],
    });
    useStore.getState().addObjective(objective('a', 0));
    await settle();

    await useStore.getState().updateObjective('a', (draft) => {
      draft.keyResults = [];
    });
    await flushQueuedPrismProjectWrites();

    const projects = Object.fromEntries(useStore.getState().prismProjects.map((p) => [p.id, p]));
    expect(projects['through-result']).not.toHaveProperty('keyResultIds');
    expect(projects['named']).toMatchObject({ okrIds: ['a'], keyResultIds: ['b-kr-1'] });
  });

  it("unlinks a deleted objective's id even when the store no longer holds the objective", async () => {
    useStore.setState({ objectives: [], prismProjects: [makeProject({ id: 'p1', okrIds: ['gone', 'b'] })] });

    useStore.getState().deleteObjective('gone');
    await flushQueuedPrismProjectWrites();

    expect(useStore.getState().prismProjects[0]?.okrIds).toEqual(['b']);
  });

  it("removes a deleted objective's key-result ids too, from projects linked through them alone (S-07)", async () => {
    useStore.setState({
      prismProjects: [
        makeProject({ id: 'through-result', keyResultIds: ['a-kr-1'] }),
        makeProject({ id: 'both', okrIds: ['b'], keyResultIds: ['a-kr-1', 'b-kr-1'] }),
      ],
    });
    useStore.getState().addObjective(objective('a', 0));
    useStore.getState().addObjective(objective('b', 1));
    await settle();

    await useStore.getState().deleteObjective('a');
    await flushQueuedPrismProjectWrites();

    const projects = Object.fromEntries(useStore.getState().prismProjects.map((p) => [p.id, p]));
    expect(projects['through-result']).not.toHaveProperty('keyResultIds');
    expect(projects['both']).toMatchObject({ okrIds: ['b'], keyResultIds: ['b-kr-1'] });
  });
});
