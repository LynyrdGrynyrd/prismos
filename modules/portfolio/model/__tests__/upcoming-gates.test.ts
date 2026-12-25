import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { upcomingGates } from '../upcoming-gates';

const TODAY = '2026-12-24';
const upcoming = (...projects: Parameters<typeof makeProject>[0][]) =>
  upcomingGates(projects.map((p) => makeProject({ stage: 'development', ...p })), TODAY, 30).map(({ project, gate, date }) => [project.id, gate, date]);

describe('upcomingGates', () => {
  it('lists the reviews due from today through the window, soonest first', () => {
    expect(
      upcoming(
        { id: 'last-day', nextGateDate: '2027-01-23' },
        { id: 'today', nextGateDate: TODAY },
        { id: 'missed', nextGateDate: '2026-12-23' },
        { id: 'beyond', nextGateDate: '2027-01-24' },
      ),
    ).toEqual([
      ['today', 4, TODAY],
      ['last-day', 4, '2027-01-23'],
    ]);
  });

  it("falls back to the planned date of the gate that closes the stage, and no other gate's", () => {
    expect(upcoming({ id: 'planned', projectedGateDates: { '3': '2026-12-30', '4': '2027-01-05' } })).toEqual([['planned', 4, '2027-01-05']]);
    expect(upcoming({ id: 'agreed', nextGateDate: '2027-01-10', projectedGateDates: { '4': '2027-01-05' } })).toEqual([['agreed', 4, '2027-01-10']]);
    expect(upcoming({ id: 'none' })).toEqual([]);
  });

  it('leaves out a killed project and a stage no gate closes', () => {
    expect(upcoming({ id: 'dead', status: 'killed', nextGateDate: '2027-01-05' }, { id: 'launched', stage: 'post-launch', nextGateDate: '2027-01-05' })).toEqual([]);
  });
});
