import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import type { ScorecardRater } from '@/modules/strategy/model';

const rater = (id: string, scores: Record<string, number> = {}): ScorecardRater => ({
  id,
  name: `Rater ${id}`,
  role: 'gatekeeper',
  scores,
  scoredAt: '2026-12-12T00:00:00.000Z',
});

/** Lets the fire-and-forget DAL writes settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('scorecard slice (S-09)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setDAL(localStorageDAL);
    useStore.setState({ scorecards: [] });
  });

  afterEach(() => resetDALForTests());

  it('creates the scorecard with its first rater, then adds and replaces raters on it, saving each time', async () => {
    const { saveScorecardRater } = useStore.getState();
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a'));
    saveScorecardRater('p1', 'vbs-2023', 3, rater('b'));
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a', { S1: 7 }));
    await settle();

    const [scorecard] = useStore.getState().scorecards;
    expect(useStore.getState().scorecards).toHaveLength(1);
    expect(scorecard).toMatchObject({ projectId: 'p1', kind: 'vbs-2023', gateNumber: 3 });
    expect(scorecard?.raters.map((r) => [r.id, r.scores])).toEqual([
      ['a', { S1: 7 }],
      ['b', {}],
    ]);
    expect(await localStorageDAL.scorecards.list()).toEqual([scorecard]);
  });

  it('keeps one scorecard per gate: another gate starts its own', async () => {
    const { saveScorecardRater } = useStore.getState();
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a'));
    saveScorecardRater('p1', 'vbs-2023', 4, rater('a'));
    await settle();

    expect(useStore.getState().scorecards.map((s) => s.gateNumber)).toEqual([3, 4]);
    expect(await localStorageDAL.scorecards.list()).toHaveLength(2);
  });

  it('removes a rater and their scores, and saves the scorecard', async () => {
    const { saveScorecardRater } = useStore.getState();
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a', { S1: 8 }));
    saveScorecardRater('p1', 'vbs-2023', 3, rater('b', { S1: 2 }));
    const id = useStore.getState().scorecards[0]!.id;

    useStore.getState().removeScorecardRater(id, 'a');
    await settle();

    expect(useStore.getState().scorecards[0]?.raters.map((r) => r.id)).toEqual(['b']);
    expect((await localStorageDAL.scorecards.get(id))?.raters.map((r) => r.id)).toEqual(['b']);
  });

  it("sends a scorecard's writes in order: an update waits for a slow create, and the newest record lands last", async () => {
    const calls: string[] = [];
    const slowCreate = new Promise<void>((resolve) => setTimeout(resolve, 20));
    setDAL({
      ...localStorageDAL,
      scorecards: {
        ...localStorageDAL.scorecards,
        create: async (scorecard) => {
          calls.push('create started');
          await slowCreate;
          calls.push('create done');
          return scorecard;
        },
        update: async (_id, scorecard) => {
          calls.push(`update ${JSON.stringify(scorecard.raters[0]?.scores)}`);
        },
      },
    });
    const { saveScorecardRater } = useStore.getState();

    saveScorecardRater('p1', 'vbs-2023', 3, rater('a'));
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a', { S1: 8 }));
    saveScorecardRater('p1', 'vbs-2023', 3, rater('a', { S1: 8, S2: 6 }));
    await new Promise((resolve) => setTimeout(resolve, 40));

    expect(calls).toEqual(['create started', 'create done', 'update {"S1":8}', 'update {"S1":8,"S2":6}']);
  });
});
