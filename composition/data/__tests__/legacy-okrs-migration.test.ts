import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_PORTFOLIO } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { objectivesFromLegacyOkrs, type Objective } from '@/modules/strategy/model';
import { createDrizzleDAL } from '../dal-server';
import { encodeRecord } from '../db-codec/codec';
import { projectCodec } from '../db-codec/project';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0012_move_legacy_okrs';

const OKRS = [
  { id: 'okr-circular', objective: ' Grow circular-economy sales ', keyResults: ['25% of new-product sales', '  ', 'Three certified grades'] },
  { id: 'okr-moved', objective: 'Moved before the migration', keyResults: ['A result'] },
  { id: 'okr-blank', objective: '\t', keyResults: [] },
  { id: ' ', objective: '', keyResults: ['Untitled result'] },
];
/** Stored by a client move that stopped part-way, with its title and key result edited since. */
const [MOVED] = objectivesFromLegacyOkrs([OKRS[1]!], DEMO_PORTFOLIO.id, '2026-12-01T00:00:00.000Z').map((objective) => ({
  ...objective,
  sortOrder: 1,
  title: 'Moved and renamed',
  keyResults: [{ id: 'kr-edited', title: 'An edited result', unit: '%', baseline: 0, target: 10, current: 4, dueDate: null }],
}));

let older: OlderDatabase;

beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  const dal = createDrizzleDAL(older.db);
  await dal.portfolio.upsert({ ...DEMO_PORTFOLIO, settings: { ...DEMO_PORTFOLIO.settings, okrs: OKRS } });
  // Only the columns the older table has: later migrations add more.
  await older.insertOlderRow(
    'projects',
    encodeRecord(projectCodec, makeProject({ id: 'p1', portfolioId: DEMO_PORTFOLIO.id, okrIds: ['okr-circular', 'okr-blank'] })),
  );
  await dal.objectives.create(MOVED!);

  await older.migrateToCurrent();
});

afterAll(() => older.close());

const withoutTimes = ({ createdAt: _c, updatedAt: _u, ...objective }: Objective) => objective;

describe(`migration ${MIGRATION} (S-04)`, () => {
  it('turns settings OKRs into objectives as objectivesFromLegacyOkrs does, and keeps one already moved', async () => {
    const dal = createDrizzleDAL(older.db);
    const converted = objectivesFromLegacyOkrs(OKRS, DEMO_PORTFOLIO.id, '2026-12-12T00:00:00.000Z');

    const stored = (await dal.objectives.list()).toSorted((a, b) => a.sortOrder - b.sortOrder);
    expect(stored.map(withoutTimes)).toEqual([converted[0], MOVED, converted[2], converted[3]].map((o) => withoutTimes(o!)));
  });

  it('saves the settings without the OKRs and leaves the projects linked', async () => {
    const dal = createDrizzleDAL(older.db);

    const portfolio = await dal.portfolio.get();
    expect(portfolio?.settings).not.toHaveProperty('okrs');
    expect(portfolio?.settings.strategicBuckets).toEqual(DEMO_PORTFOLIO.settings.strategicBuckets);
    expect((await dal.projects.get('p1'))?.okrIds).toEqual(['okr-circular', 'okr-blank']);
  });
});
