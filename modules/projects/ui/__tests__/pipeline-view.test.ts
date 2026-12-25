import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_VIEW, filterCounts, filterPipeline, pipelineQuery, readPipelineView, type PipelineView } from '../pipeline-view';

const read = (query: string) => readPipelineView(new URLSearchParams(query));

describe('the pipeline view in the address', () => {
  it('opens on the projects still under way, by name, with nothing in the address', () => {
    expect(read('')).toEqual(DEFAULT_VIEW);
    expect(DEFAULT_VIEW.statuses).toEqual(['active', 'on-hold', 'red-flag']);
    expect(pipelineQuery(DEFAULT_VIEW)).toBe('');
  });

  it('comes back from its own query string', () => {
    const view: PipelineView = {
      search: 'PA6 & film',
      stages: ['development', 'rapid:development'],
      types: ['radical', 'adjacent'],
      statuses: ['killed'],
      sort: 'ecv',
      direction: 'desc',
      layout: 'page',
    };
    expect(read(pipelineQuery(view))).toEqual(view);
    // Every status: an empty list, which would otherwise read as the default.
    expect(read(pipelineQuery({ ...view, statuses: [] })).statuses).toEqual([]);
  });

  it("drops a chart link's statuses from the address when they are the default, in any order", () => {
    expect(pipelineQuery(read('stage=testing&status=red-flag&status=active&status=on-hold'))).toBe('stage=testing');
  });

  it('leaves out values it does not know', () => {
    expect(read('stage=nonsense&type=huge&status=gone&sort=lead&dir=up&view=board')).toEqual(DEFAULT_VIEW);
  });
});

describe('filterPipeline', () => {
  const projects = [
    makeProject({ id: 'a', name: 'Alpha', sponsor: 'VP Mobility', lead: 'Ana Ruiz', description: 'Nylon frame' }),
    makeProject({ id: 'b', name: 'Beta', sponsor: 'VP Packaging', lead: 'Kenji Mori', description: 'Barrier film' }),
    makeProject({ id: 'k', name: 'Killed film', sponsor: 'VP Packaging', status: 'killed' }),
    makeProject({ id: 'c', name: 'Completed film', sponsor: 'VP Mobility', status: 'completed' }),
  ];
  const ids = (change: Partial<PipelineView>) => filterPipeline(projects, { ...DEFAULT_VIEW, ...change }).shown.map((p) => p.id);

  it.each([
    ['name', 'alph', ['a']],
    ['description', 'BARRIER', ['b']],
    ['lead', 'kenji', ['b']],
    ['sponsor', ' vp mobility ', ['a']],
  ])('searches the %s', (_field, search, expected) => {
    expect(ids({ search })).toEqual(expected);
  });

  it('keeps killed and completed projects back until asked, and counts the ones that match the rest', () => {
    expect(filterPipeline(projects, DEFAULT_VIEW)).toMatchObject({ ended: 2 });
    expect(ids({})).toEqual(['a', 'b']);
    expect(filterPipeline(projects, { ...DEFAULT_VIEW, search: 'packaging' })).toMatchObject({ shown: [projects[1]], ended: 1 });
    // An active project the status filter hides has not ended.
    expect(filterPipeline(projects, { ...DEFAULT_VIEW, statuses: ['killed'] })).toMatchObject({ ended: 1 });
    expect(ids({ statuses: [] })).toEqual(['a', 'b', 'k', 'c']);
    expect(ids({ statuses: ['killed'] })).toEqual(['k']);
  });

  it('counts what narrows the list, the default statuses apart', () => {
    expect(filterCounts(DEFAULT_VIEW)).toEqual({ status: 0, all: 0 });
    expect(filterCounts({ ...DEFAULT_VIEW, search: 'x', stages: ['testing'], statuses: ['killed', 'active'] })).toEqual({ status: 2, all: 4 });
  });
});
