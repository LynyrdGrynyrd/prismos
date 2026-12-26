// @vitest-environment node
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectBodySchema } from '@/composition/public-api/agent-inputs';
import type { FieldChange } from '@/composition/public-api/agent-writes';
import { CHANCES_SET, FACTS } from '@/composition/public-api/project-facts';
import { agentChanges } from '@/db/schema';
import { enteredCost } from '@/modules/financials/model';
import { EVEN_PROBABILITIES, chancesUntouched, noRank, type PrismProject } from '@/modules/projects/model';

vi.mock('@/platform/auth/auth-session', () => ({ getAuthenticatedUser: async () => ({ userId: 'director', name: 'Dana', role: 'director' }) }));

import { PATCH as patch } from '../projects/[id]/route';
import { ROBO, ask, callTool, changes, openForAgents, reset, said, send, status, undo, type AgentWorld, type Result } from './agent-harness';

let world: AgentWorld;
let bearer: string;
const robo = () => world.robo();
/** One call of the agent, made from the project as it is stored now unless `version` says otherwise. */
const update = async (facts: object, version?: string): Promise<Result> => callTool(bearer, 'update_project', { project: ROBO, version: version ?? (await robo()).updatedAt, ...facts });
const changed = async (facts: object) => (await update(facts)).structuredContent;
/** A person's edit of the stored project. */
const edit = async (change: (project: PrismProject) => PrismProject) => {
  const project = await robo();
  await world.dal.projects.update(ROBO, { ...change(project), updatedAt: new Date(Date.parse(project.updatedAt) + 1).toISOString() });
};
const editFinancials = (patchOf: Partial<PrismProject['financials']>) => edit((project) => ({ ...project, financials: { ...project.financials, ...patchOf } }));

/** When a change of the agent entered the chances, which only its record tells. */
const enteredBy = async (changeId: string) => {
  const [row] = await world.db.select().from(agentChanges).where(eq(agentChanges.id, changeId));
  return (JSON.parse(row!.changes) as FieldChange[]).find(({ field }) => field === CHANCES_SET)!.after;
};

beforeAll(async () => {
  world = await openForAgents();
});
beforeEach(async () => {
  await reset(world);
  bearer = await world.token('director');
});

describe('what a change of facts does to the money', () => {
  it("takes Cooper's Robo-Picker from $1,112,500 to $1,012,500 when development costs $100,000 more, and Undo brings it back", async () => {
    const { project: read } = (await callTool(bearer, 'get_project', { project: ROBO })).structuredContent;
    expect(read).toMatchObject({ ecv: 1_112_500 });
    const { devCost } = (await robo()).financials;
    const args = { project: ROBO, version: read!.version, costs: { development: devCost + 100_000 } };

    const answer = (await callTool(bearer, 'update_project', args)).structuredContent;
    expect(answer).toMatchObject({ repeated: false, changed: [{ field: 'costs.development', before: devCost, after: devCost + 100_000 }], project: { ecv: 1_012_500 } });
    const { financials } = await robo();
    expect(financials.ecv).toBeCloseTo(1_012_500, 0);
    // PI and what is still ahead follow, as the answer says too.
    expect(financials.resourcesRemaining).toBe(1_900_000);
    expect(answer.project).toMatchObject({ resourcesRemaining: 1_900_000, productivityIndex: 0.53, version: (await robo()).updatedAt });

    expect(await undo(answer.changeId)).toEqual([200, []]);
    expect((await robo()).financials).toMatchObject({ devCost, resourcesRemaining: 1_800_000 });
    expect((await robo()).financials.ecv).toBeCloseTo(1_112_500, 0);
    // The same call again, its old version and all, says who took it back and changes nothing.
    expect((await callTool(bearer, 'update_project', args)).structuredContent).toMatchObject({ repeated: true, undoneBy: 'Dana', project: { ecv: 1_112_500 } });
  });

  it('counts money spent as gone: it leaves the ECV and the PI, in place of what was stored', async () => {
    await editFinancials({ actualCostByStage: { discovery: 5, development: 50_000 } });
    const answer = await changed({ spent: { development: 100_000 } });
    expect(answer).toMatchObject({ changed: [{ field: 'spent.development', before: 50_000, after: 100_000 }], project: { ecv: 1_212_500, resourcesRemaining: 1_700_000 } });
    expect((await robo()).financials.actualCostByStage).toEqual({ discovery: 5, development: 100_000 });
    // $0 is an answer; null is none.
    await changed({ spent: { testing: 0, development: null } });
    expect((await robo()).financials.actualCostByStage).toEqual({ discovery: 5, testing: 0 });
    expect((await undo(answer.changeId))[0]).toBe(409);
  });

  it('keeps a cost entered as $0 apart from one nobody knows', async () => {
    const cost = async () => enteredCost((await robo()).financials, 'validationCost');
    const { validationCost } = (await robo()).financials;
    const free = await changed({ costs: { testing: 0 } });
    expect([await cost(), (await robo()).financials.zeroCosts]).toEqual([0, ['validationCost']]);
    expect(free.project!.noRankReason).toBeNull();

    const blank = await changed({ costs: { testing: null } });
    expect(blank.changed).toEqual([{ field: 'costs.testing', before: 0, after: null }]);
    expect(await cost()).toBeNull();
    expect(blank.project!.noRankReason).toBe('Testing cost not entered');

    // Undo gives each back as it was: the $0 as a $0, not a blank, and then the estimate.
    expect(await undo(blank.changeId)).toEqual([200, []]);
    expect(await cost()).toBe(0);
    expect(await undo(free.changeId)).toEqual([200, []]);
    expect(await cost()).toBe(validationCost);
    // And a blank stays blank through a change and its Undo.
    await editFinancials({ validationCost: 0, zeroCosts: [] });
    const entered = await changed({ costs: { testing: 5 } });
    expect(entered.changed[0]).toEqual({ field: 'costs.testing', before: null, after: 5 });
    await undo(entered.changeId);
    expect(await cost()).toBeNull();
  });

  it('puts back chances nobody had estimated as untouched, so the project gets no rank from them', async () => {
    await edit(({ financials: { probabilitiesSetAt: _set, ...financials }, ...project }) => ({ ...project, financials: { ...financials, ...EVEN_PROBABILITIES } }));
    expect(noRank(await robo())?.kind).toBe('chances-not-entered');

    const answer = await changed({ chances: { pc: 0.8 } });
    // When they were entered is for Undo alone.
    expect(answer.changed).toEqual([{ field: 'chances.pc', before: null, after: 0.8 }]);
    expect((await changes())[0]!.changes).toEqual(answer.changed);
    expect(chancesUntouched((await robo()).financials)).toBe(false);
    expect(await undo(answer.changeId)).toEqual([200, []]);
    expect((await robo()).financials.probabilitiesSetAt).toBeUndefined();
    expect(chancesUntouched((await robo()).financials)).toBe(true);

    // 50% is what it starts with, and an answer once somebody gives it.
    expect((await changed({ chances: { pc: 0.5 } })).changed).toEqual([{ field: 'chances.pc', before: null, after: 0.5 }]);
    expect(chancesUntouched((await robo()).financials)).toBe(false);
  });

  it('leaves person-days, which are typed and not derived, as they are', async () => {
    await editFinancials({ resourcesRemainingUnit: 'person-days', resourcesRemaining: 120 });
    expect((await changed({ costs: { development: 1 } })).project).toMatchObject({ resourcesRemaining: 120, resourcesRemainingUnit: 'person-days' });
  });
});

describe('a change of facts', () => {
  it('changes names, dates and cash flows, one call for several, and leaves the rest as it was', async () => {
    const before = await robo();
    const facts = { name: 'Robo-Picker II', startDate: '2026-02-01', targetLaunchDate: null, cashFlows: [{ year: 2, amount: -5 }, { year: 0, amount: 9_000_000 }] };
    await edit((project) => ({ ...project, targetLaunchDate: '2028-01-01' }));
    const answer = await changed(facts);
    const after = await robo();
    expect(after).toMatchObject({ name: 'Robo-Picker II', startDate: '2026-02-01', stage: before.stage, gateNumber: before.gateNumber, status: before.status });
    expect(after).not.toHaveProperty('targetLaunchDate');
    expect(after.financials.cashFlows).toEqual([{ year: 0, amount: 9_000_000 }, { year: 2, amount: -5 }]);
    expect(answer).toMatchObject({ record: { id: ROBO, name: before.name }, project: { name: 'Robo-Picker II' } });
    expect(answer.changed.map(({ field }) => field)).toEqual(['name', 'startDate', 'targetLaunchDate', 'cashFlows']);
    expect(await undo(answer.changeId)).toEqual([200, []]);
    const { updatedAt: _now, financials, ...rest } = await robo();
    const { updatedAt: _then, financials: was, ...then } = before;
    expect(rest).toEqual({ ...then, targetLaunchDate: '2028-01-01' });
    expect(financials.cashFlows).toEqual(was.cashFlows);
  });

  it('made from an older copy is refused, and stores nothing', async () => {
    const { updatedAt } = await robo();
    await edit((project) => ({ ...project, lead: 'Sam' }));
    const before = await robo();
    const words = `“${before.name}” has changed since that version. Call get_project again, check that your change still holds, and send its new version.`;
    expect(await said(update({ costs: { development: 1 } }, updatedAt))).toEqual([true, words]);
    expect(await status(send(patch, bearer, { version: updatedAt, costs: { development: 1 } }, ROBO, 'PATCH'))).toEqual([409, words]);
    expect((await update({ costs: { development: 1 } }, 'latest')).isError).toBe(true);
    expect(await robo()).toEqual(before);
    expect(await changes()).toEqual([]);
  });

  it('is told what is wrong with it, sets no figure Pippin works out, moves no stage, and stores nothing', async () => {
    await edit((project) => ({ ...project, startDate: '2026-05-01', targetLaunchDate: '2027-01-01' }));
    const before = await robo();
    const chance = 'Send a chance from 0 to 1, such as 0.6 for 60%';
    const year = 'Year 0 is the launch year and 50 the last, never a calendar year';
    const cases: [object, string | RegExp][] = [
      [{ stage: 'launch' }, /"stage"/],
      [{ status: 'killed', gateNumber: 5 }, /"status", "gateNumber"/],
      [{ ecv: 5 }, /"ecv"/],
      [{ financials: { ecv: 5 } }, /"financials"/],
      [{ costs: { ecv: 5 } }, /^costs: .*"ecv"/],
      [{ chances: { ps: 0.5 } }, /^chances: .*"ps"/],
      [{ chances: { pc: 60 } }, `chances.pc: ${chance}`],
      [{ chances: { pc: -0.1 } }, `chances.pc: ${chance}`],
      [{ chances: { pc: null } }, `chances.pc: ${chance}`],
      [{ cashFlows: [{ year: 2027, amount: 5 }] }, `cashFlows.0.year: ${year}`],
      [{ cashFlows: [{ year: -1, amount: 5 }] }, `cashFlows.0.year: ${year}`],
      [{ cashFlows: [{ year: 1, amount: 5 }, { year: 1, amount: 6 }] }, 'cashFlows: It names a year twice'],
      [{ cashFlows: [{ year: 1, amount: 1e300 }] }, /^cashFlows.0.amount: /],
      [{ costs: { launch: -1 } }, /^costs.launch: /],
      [{ spent: { launch: 1e300 } }, /^spent.launch: /],
      [{ name: ' ' }, /^name: /],
      [{ startDate: '0027-01-01' }, 'startDate: Enter a year from 2000 to 2099'],
      [{ targetLaunchDate: '2026-04-30' }, 'The launch is before the start date.'],
      [{ startDate: '2027-01-02' }, 'The launch is before the start date.'],
      [{ targetLaunchDate: '2027-01-01', costs: {} }, 'That is what the project says already. Nothing was changed.'],
      [{}, 'That is what the project says already. Nothing was changed.'],
    ];
    for (const [facts, words] of cases) {
      const answer = await status(send(patch, bearer, { version: before.updatedAt, ...facts }, ROBO, 'PATCH'));
      expect(answer, JSON.stringify(facts)).toEqual([400, typeof words === 'string' ? words : expect.stringMatching(words)]);
    }
    expect((await update({ ecv: 5 })).isError).toBe(true);
    expect(await robo()).toEqual(before);
    expect(await changes()).toEqual([]);
  });

  it('of a cost goes through though somebody stored a launch before the start long ago', async () => {
    await edit((project) => ({ ...project, startDate: '2027-05-01', targetLaunchDate: '2027-01-01' }));
    expect((await changed({ costs: { launch: 7 } })).repeated).toBe(false);
  });

  it('is a director’s to make, and to undo', async () => {
    for (const role of ['evaluator', 'viewer'] as const) {
      const theirs = await world.token(role);
      expect(await status(send(patch, theirs, { version: (await robo()).updatedAt, name: 'X' }, ROBO, 'PATCH'))).toEqual([403, 'The member who made this token may not change a project, which takes a director.']);
    }
    expect((await send(patch, await world.token('director', false), { version: (await robo()).updatedAt, name: 'X' }, ROBO, 'PATCH')).status).toBe(403);
    expect((await send(patch, bearer, { version: (await robo()).updatedAt, name: 'X' }, ROBO, 'PATCH')).status).toBe(200);
  });

  it('asks Claude Code for a person each time, unlike an idea or a risk', async () => {
    const { tools } = await ask(bearer, 'tools/list', {});
    const asks = tools.filter(({ _meta }) => _meta && 'anthropic/requiresUserInteraction' in _meta);
    expect(asks.map(({ name, _meta }) => [name, _meta])).toEqual([['update_project', { 'anthropic/requiresUserInteraction': true }]]);
  });

  it('can be made from what get_project shows: each fact it takes is in there as it is stored', async () => {
    const sample: Record<string, unknown> = { name: 'Zeta', startDate: '2031-02-03', nextGateDate: '2031-03-04', targetLaunchDate: '2031-04-05', cashFlows: [{ year: 7, amount: 123_457 }] };
    const shownLeaves = async () => {
      const { project } = (await callTool(bearer, 'get_project', { project: ROBO })).structuredContent as unknown as { project: object };
      const leaves = (value: unknown): unknown[] => (typeof value === 'object' && value !== null ? Object.values(value).flatMap(leaves) : [value]);
      return leaves(project);
    };
    const facts = Object.entries(FACTS).filter(([field]) => field !== CHANCES_SET);
    for (const [index, [field, fact]] of facts.entries()) {
      const value = sample[field] ?? (field.startsWith('chances.') ? 0.4321 + index / 10_000 : 123_000 + index);
      await edit((project) => fact.write(project, value));
      const wanted = field === 'cashFlows' ? 123_457 : value;
      expect(await shownLeaves(), field).toContain(wanted);
    }
  });

  it('knows from get_project what a stage has spent, what nobody has entered, and which chances are only the starting ones', async () => {
    await edit(({ financials: { probabilitiesSetAt: _set, ...financials }, ...project }) => ({ ...project, financials: { ...financials, ...EVEN_PROBABILITIES, actualCostByStage: { development: 50_000, testing: 0 } } }));
    const read = async () => (await callTool(bearer, 'get_project', { project: ROBO })).structuredContent.project as unknown as { costs: object[]; chancesEntered: boolean; startDate: null; targetLaunchDate: null };
    const { costs, chancesEntered, startDate } = await read();
    expect(costs).toMatchObject([{ name: 'Feasibility', spent: null }, { name: 'Development', estimate: 600_000, spent: 50_000 }, { name: 'Testing', spent: 0 }, { name: 'Launch', spent: null }]);
    expect([chancesEntered, startDate]).toEqual([false, null]);
    await changed({ chances: { pc: 0.5 } });
    expect((await read()).chancesEntered).toBe(true);
  });

  it('can name every fact the input takes, and no other', () => {
    const { version: _version, ...inputs } = ProjectBodySchema.shape;
    const names = Object.entries(inputs).flatMap(([key, schema]) => {
      const inner = schema.unwrap();
      return 'shape' in inner ? Object.keys(inner.shape).map((part) => `${key}.${part}`) : [key];
    });
    expect(names.sort()).toEqual(Object.keys(FACTS).filter((field) => field !== CHANCES_SET).sort());
  });
});

describe('Undo of a change of facts', () => {
  it('puts back what still has the agent’s value, leaves what a person changed since, and names it', async () => {
    const { devCost } = (await robo()).financials;
    const answer = await changed({ costs: { development: 1, testing: 2 }, name: 'Agent’s name' });
    await editFinancials({ validationCost: 3 });
    expect(await undo(answer.changeId)).toEqual([200, ['Testing estimate']]);
    const after = await robo();
    expect(after.financials).toMatchObject({ devCost, validationCost: 3 });
    expect(after.name).not.toBe('Agent’s name');
  });

  it('refuses when a person has changed all of it, and stores nothing', async () => {
    const answer = await changed({ costs: { development: 1 } });
    await editFinancials({ devCost: 3 });
    const before = await robo();
    expect(await undo(answer.changeId)).toEqual([409, 'Someone has changed all of this since, so it stays.']);
    expect(await robo()).toEqual(before);
    expect(await changes()).toMatchObject([{ undoneBy: null, mayUndo: true }]);
  });

  it('takes two changes of chances back in either order: with both gone nobody has entered any, and the project has no rank', async () => {
    for (const oldestFirst of [true, false]) {
      await edit(({ financials: { probabilitiesSetAt: _set, ...financials }, ...project }) => ({ ...project, financials: { ...financials, ...EVEN_PROBABILITIES } }));
      const ids = [(await changed({ chances: { pc: 0.8 } })).changeId, (await changed({ chances: { pd: 0.7 } })).changeId, (await changed({ chances: { pv: 0.6 } })).changeId];
      for (const id of oldestFirst ? ids : ids.reverse()) expect(await undo(id)).toEqual([200, []]);
      expect((await robo()).financials.probabilitiesSetAt).toBeUndefined();
      expect(noRank(await robo())?.kind).toBe('chances-not-entered');
    }
  });

  it('puts back when a person entered the chances, past the agent’s calls that are undone by now', async () => {
    const entered = '2026-11-01T00:00:00.000Z';
    await editFinancials({ probabilitiesSetAt: entered });
    const first = (await changed({ chances: { pc: 0.8 } })).changeId;
    const second = (await changed({ chances: { pd: 0.7 } })).changeId;
    const third = (await changed({ chances: { pv: 0.6 } })).changeId;
    const at = (await robo()).financials.probabilitiesSetAt;
    await undo(second);
    // The third is the latest and stands, so when it was made stands too.
    expect((await robo()).financials.probabilitiesSetAt).toBe(at);
    await undo(third);
    expect((await robo()).financials.probabilitiesSetAt).toBe(await enteredBy(first));
    await undo(first);
    expect((await robo()).financials.probabilitiesSetAt).toBe(entered);
  });

  it('leaves the dates, and undoes the rest, when a person has moved one so that the launch would come first', async () => {
    await edit((project) => ({ ...project, startDate: '2026-02-01', targetLaunchDate: '2027-06-01' }));
    const { devCost } = (await robo()).financials;
    const answer = await changed({ startDate: '2026-01-01', nextGateDate: '2026-12-01', costs: { development: 1 } });
    await edit((project) => ({ ...project, targetLaunchDate: '2026-01-15' }));
    expect(await undo(answer.changeId)).toEqual([200, ['Start date']]);
    const after = await robo();
    expect(after).toMatchObject({ startDate: '2026-01-01', targetLaunchDate: '2026-01-15', financials: { devCost } });
    expect(after.nextGateDate).not.toBe('2026-12-01');

    // With nothing but that date in it, there is nothing to undo.
    await edit((project) => ({ ...project, startDate: '2026-02-01', targetLaunchDate: '2027-06-01' }));
    const date = await changed({ startDate: '2025-12-01' });
    await edit((project) => ({ ...project, targetLaunchDate: '2026-01-15' }));
    expect(await undo(date.changeId)).toEqual([409, 'The launch would come before the start date, so it stays.']);
    expect((await robo()).startDate).toBe('2025-12-01');
  });

  it('keeps a chance a person entered since, and that somebody has', async () => {
    await edit(({ financials: { probabilitiesSetAt: _set, ...financials }, ...project }) => ({ ...project, financials: { ...financials, ...EVEN_PROBABILITIES } }));
    const answer = await changed({ chances: { pc: 0.8 } });
    await editFinancials({ probabilityDevelopmentSuccess: 0.7, probabilitiesSetAt: '2026-12-31T00:00:00.000Z' });
    expect(await undo(answer.changeId)).toEqual([200, []]);
    expect((await robo()).financials).toMatchObject({ probabilityCommercialSuccess: 0.5, probabilityDevelopmentSuccess: 0.7, probabilitiesSetAt: '2026-12-31T00:00:00.000Z' });
  });
});
