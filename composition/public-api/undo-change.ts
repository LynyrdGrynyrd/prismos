import { isDeepStrictEqual } from 'node:util';
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { RefusedWrite } from '@/composition/data/api/refused-write';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';
import { agentChanges } from '@/db/schema';
import { DEFAULT_PS_MODEL, calculateAllPrism } from '@/modules/prism/model';
import type { AuthenticatedUser } from '@/platform/auth/auth-user';
import { hasPermission } from '@/platform/auth/permissions';
import type { PrismEvaluationModel, PrismProject } from '@/modules/projects/model';
import { AGENT_TOOLS, isOrdered, launchesTooEarly, saveEdit, shown, withFacts, type AgentTool, type FactChange, type FieldChange } from './agent-writes';
import { CHANCES_SET, FACTS } from './project-facts';

/** Whether this person may do by hand what taking the change back does: a run of scores is also its own scorer's to remove. */
function mayUndo({ userId, role }: AuthenticatedUser, change: { tool: string; userId: string | null }): boolean {
  const { takes, undoTakes } = AGENT_TOOLS[change.tool as AgentTool];
  return hasPermission(role, undoTakes) || (change.tool === 'add_ai_scores' && change.userId === userId && hasPermission(role, takes));
}

/** The changes on one page of the list. */
const PAGE = 50;

/**
 * What agents changed, the latest first, in one record or in all of them, and whether this person may take each
 * back: one page, from the change `before` on when given, and whether there are older ones.
 */
export async function listChanges(db: Db, person: AuthenticatedUser, { record, before }: { record?: string | undefined; before?: string | undefined } = {}) {
  const { id, at, memberName, tokenName, recordName, changes, undoneBy, tool, userId } = agentChanges;
  const rows = await db
    .select({ id, at, memberName, tokenName, recordName, changes, undoneBy, tool, userId })
    .from(agentChanges)
    .where(
      and(
        record === undefined ? undefined : eq(agentChanges.recordId, record),
        // By time and id, since two agents can change something at one moment.
        before === undefined ? undefined : sql`(${at}, ${id}) < (select ${at}, ${id} from ${agentChanges} where ${id} = ${before})`,
      ),
    )
    .orderBy(desc(at), desc(id))
    .limit(PAGE + 1);
  const listed = rows.slice(0, PAGE).map(({ tool: made, userId: by, ...row }) => ({
    ...row,
    changes: shown(row.changes),
    mayUndo: row.undoneBy === null && mayUndo(person, { tool: made, userId: by }),
  }));
  return { changes: listed, older: rows.length > PAGE };
}
export type AgentChanges = Awaited<ReturnType<typeof listChanges>>;
export type AgentChange = AgentChanges['changes'][number];

/** Takes back what was added. A person's work on it since keeps it there; one they removed is gone as asked. */
async function takeOut(dal: ServerDAL, recordId: string, { field, after: added }: Exclude<FieldChange, FactChange>): Promise<void> {
  if (field === 'idea') {
    const idea = await dal.ideas.get(recordId);
    if (idea && !isDeepStrictEqual(idea, added)) throw new RefusedWrite(409, 'Someone has worked on this idea since, so it stays.');
    if (idea) await dal.ideas.delete(recordId);
    return;
  }
  const project = await dal.projects.get(recordId);
  if (field === 'aiRun') {
    if (project) await takeOutRun(dal, project, added.id);
    return;
  }
  const risk = project?.risks?.find(({ id }) => id === added.id);
  if (!project || !risk) return;
  if (!isDeepStrictEqual(risk, added)) throw new RefusedWrite(409, 'Someone has changed this risk since, so it stays.');
  await saveEdit(dal, project, { ...project, risks: project.risks!.filter((other) => other !== risk) });
}

/** Takes an AI run off its evaluation, which goes too when the run made it and holds nothing else, and works the results out again. */
async function takeOutRun(dal: ServerDAL, project: PrismProject, runId: string): Promise<void> {
  const holds = (evaluation: PrismEvaluationModel) => evaluation.raters.some(({ id }) => id === runId);
  if (!project.prismEvaluations.some(holds)) return;
  const psModel = (await dal.portfolio.get())?.settings.psModel ?? DEFAULT_PS_MODEL;
  const prismEvaluations = project.prismEvaluations.flatMap((evaluation) => {
    if (!holds(evaluation)) return [evaluation];
    const rest = {
      ...evaluation,
      raters: evaluation.raters.filter(({ id }) => id !== runId),
      raterScores: evaluation.raterScores.filter(({ raterId }) => raterId !== runId),
      updatedAt: new Date().toISOString(),
    };
    return rest.raters.length === 0 && !rest.prompts && !rest.stage1 ? [] : [{ ...rest, calculations: calculateAllPrism(rest, psModel) }];
  });
  await saveEdit(dal, project, { ...project, prismEvaluations });
}

/**
 * When the chances were entered, before this change: past the changes of agents that are undone by now, or an
 * Undo of the older of two would leave a time behind that says somebody has entered even odds.
 */
async function enteredBefore(tx: Pick<Db, 'select'>, recordId: string, { before }: FactChange): Promise<unknown> {
  const undone = await tx
    .select({ changes: agentChanges.changes })
    .from(agentChanges)
    .where(and(eq(agentChanges.recordId, recordId), eq(agentChanges.tool, 'update_project'), isNotNull(agentChanges.undoneAt)));
  return undone
    .flatMap(({ changes }) => (JSON.parse(changes) as FieldChange[]).filter(({ field }) => field === CHANCES_SET))
    // Each `after` is a time: from the latest back, so that one pass follows the whole way.
    .toSorted((a, b) => String(b.after).localeCompare(String(a.after)))
    .reduce((entered, earlier) => (entered === earlier.after ? earlier.before : entered), before);
}

/**
 * Puts back each fact that still has the agent's value. Resolves to the ones that stay: those a person has
 * changed since, and the dates when a person has moved one so that the launch would come before the start.
 */
async function putBack(tx: Pick<Db, 'select'>, dal: ServerDAL, recordId: string, changes: FactChange[]): Promise<FactChange[]> {
  const project = await dal.projects.get(recordId);
  if (!project) return [];
  const stands = (change: FactChange) => isDeepStrictEqual(FACTS[change.field].read(project), change.after);
  const mine = changes.filter(stands);
  if (mine.length === 0) throw new RefusedWrite(409, 'Someone has changed all of this since, so it stays.');
  const values = await Promise.all(mine.map(async (change) => ({ field: change.field, value: change.field === CHANCES_SET ? await enteredBefore(tx, recordId, change) : change.before })));
  const tooEarly = values.some(({ field }) => isOrdered(field)) && launchesTooEarly(withFacts(project, values));
  const back = tooEarly ? values.filter(({ field }) => !isOrdered(field)) : values;
  if (back.length === 0) throw new RefusedWrite(409, 'The launch would come before the start date, so it stays.');
  await saveEdit(dal, project, withFacts(project, back));
  return changes.filter(({ field }) => !back.some((fact) => fact.field === field));
}

/**
 * Undoes one change of an agent, for a person who may do the same by hand, and names the facts it left
 * because somebody has changed them since. Undone already, it does nothing.
 */
export function undoChange(db: Db, id: string, person: AuthenticatedUser): Promise<{ kept: string[] }> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(agentChanges).where(eq(agentChanges.id, id));
    if (!row) throw new RefusedWrite(404, 'Not found');
    if (!mayUndo(person, row)) throw new RefusedWrite(403, 'Your role cannot undo this');
    if (row.undoneAt !== null) return { kept: [] };
    const dal = createDrizzleDAL(tx);
    const facts: FactChange[] = [];
    for (const change of JSON.parse(row.changes) as FieldChange[]) {
      if (change.field === 'idea' || change.field === 'risk' || change.field === 'aiRun') await takeOut(dal, row.recordId, change);
      else facts.push(change);
    }
    const kept = facts.length > 0 ? await putBack(tx, dal, row.recordId, facts) : [];
    await tx.update(agentChanges).set({ undoneAt: Date.now(), undoneBy: person.name }).where(eq(agentChanges.id, id));
    return { kept: kept.flatMap(({ field }) => (field === CHANCES_SET ? [] : [FACTS[field].label])) };
  });
}
