import { beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { objectivesFromLegacyOkrs } from '@/modules/strategy/model';
import type { DataAccessLayer } from '../dal';
import { moveLegacyOkrs } from '../move-legacy-okrs';

const NOW = '2026-12-12T00:00:00.000Z';
const OKRS = [
  { id: 'okr-circular', objective: 'Grow circular-economy sales', keyResults: ['25% of new-product sales', 'Three certified grades'] },
  { id: 'okr-electrify', objective: 'Win in vehicle electrification', keyResults: ['Two Tier 1 approvals'] },
  { id: 'okr-healthcare', objective: 'Build a healthcare materials line', keyResults: [] },
  { id: 'okr-speed', objective: 'Qualify faster', keyResults: ['Lab-trial pass rate above 70%'] },
];
const withOkrs = { ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs: OKRS } };

describe('moveLegacyOkrs (hydrate)', () => {
  beforeEach(() => window.localStorage.clear());

  it('turns settings OKRs into objectives and saves the settings without them', async () => {
    await localStorageDAL.portfolio.upsert(withOkrs);

    await moveLegacyOkrs(localStorageDAL, NOW);

    expect(await localStorageDAL.objectives.list()).toEqual(objectivesFromLegacyOkrs(OKRS, DEMO_PORTFOLIO.id, NOW));
    expect((await localStorageDAL.portfolio.get())?.settings).not.toHaveProperty('okrs');
  });

  it('adds none on a second run', async () => {
    await localStorageDAL.portfolio.upsert(withOkrs);
    await moveLegacyOkrs(localStorageDAL, NOW);

    await moveLegacyOkrs(localStorageDAL, NOW);

    expect(await localStorageDAL.objectives.list()).toHaveLength(4);
  });

  it('keeps an objective already stored as it is and adds only the OKRs not stored yet', async () => {
    const [kept] = objectivesFromLegacyOkrs(OKRS.slice(0, 1), DEMO_PORTFOLIO.id, '2026-01-01T00:00:00.000Z');
    await localStorageDAL.objectives.create(kept!);
    await localStorageDAL.portfolio.upsert(withOkrs);

    await moveLegacyOkrs(localStorageDAL, NOW);

    expect(await localStorageDAL.objectives.list()).toEqual([kept, ...objectivesFromLegacyOkrs(OKRS, DEMO_PORTFOLIO.id, NOW).slice(1)]);
    expect((await localStorageDAL.portfolio.get())?.settings).not.toHaveProperty('okrs');
  });

  it('finishes on the next run a move that stopped part-way, and keeps the OKRs until then', async () => {
    await localStorageDAL.portfolio.upsert(withOkrs);
    let creates = 0;
    const failingSecondCreate: DataAccessLayer = {
      ...localStorageDAL,
      objectives: {
        ...localStorageDAL.objectives,
        create: async (objective) => {
          if (++creates === 2) throw new Error('quota exceeded');
          return localStorageDAL.objectives.create(objective);
        },
      },
    };

    await expect(moveLegacyOkrs(failingSecondCreate, NOW)).rejects.toThrow('quota exceeded');
    expect((await localStorageDAL.portfolio.get())?.settings.okrs).toEqual(OKRS);

    await moveLegacyOkrs(localStorageDAL, NOW);

    expect(await localStorageDAL.objectives.list()).toEqual(objectivesFromLegacyOkrs(OKRS, DEMO_PORTFOLIO.id, NOW));
    expect((await localStorageDAL.portfolio.get())?.settings).not.toHaveProperty('okrs');
  });

  it('changes nothing when the settings carry no OKRs', async () => {
    await localStorageDAL.portfolio.upsert(DEMO_PORTFOLIO);
    const before = window.localStorage.getItem('prismos-prism-portfolio');

    await moveLegacyOkrs(localStorageDAL, NOW);

    expect(window.localStorage.getItem('prismos-prism-portfolio')).toBe(before);
    expect(await localStorageDAL.objectives.list()).toEqual([]);
  });
});
