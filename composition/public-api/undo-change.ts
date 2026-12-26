import { isDeepStrictEqual } from 'node:util';
import { desc, eq } from 'drizzle-orm';
import { RefusedWrite } from '@/composition/data/api/refused-write';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';
import { agentChanges } from '@/db/schema';
import { DEFAULT_PS_MODEL, calculateAllPrism } from '@/modules/prism/model';
import type { AuthenticatedUser } from '@/platform/auth/auth-user';
import { hasPermission } from '@/platform/auth/permissions';
import type { PrismEvaluationModel, PrismProject } from '@/modules/projects/model';
import { AGENT_TOOLS, saveEdit, saveFacts, shown, type AgentTool, type FactChange, type FieldChange } from './agent-writes';
import { CHANCES_SET, FACTS } from './project-facts';

/** Whether this person may do by hand what taking the change back does: a run of scores is also its own scorer's to remove. */
function mayUndo({ userId, role }: AuthenticatedUser, change: { tool: string; userId: string | null }): boolean {
  const { takes, undoTakes } = AGENT_TOOLS[change.tool as AgentTool];
  return hasPermission(role, undoTakes) || (change.tool === 'add_ai_scores' && change.userId === userId && hasPermission(role, takes));
}

/** The most changes a list shows, the latest first. */
const LISTED = 50;

/** What agents changed, in one record or in all of them, and whether this person may take each back. */
export async function listChanges(db: Db, person: AuthenticatedUser, recordId?: string) {
  const { id, at, memberName, tokenName, recordName, changes, undoneBy, tool, userId } = agentChanges;
  const rows = await db
    .select({ id, at, memberName, tokenName, recordName, changes, undoneBy, tool, userId })
    .from(agentChanges)
    .where(recordId === undefined ? undefined : eq(agentChanges.recordId, recordId))
    .orderBy(desc(at))
    .limit(LISTED);
  return rows.map(({ tool: made, userId: by, ...row }) => ({
    ...row,
    changes: shown(row.changes),
    mayUndo: row.undoneBy === null && mayUndo(person, { tool: made, userId: by }),
  }));
}
export type AgentChange = Awaited<ReturnType<typeof listChanges>>[number];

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

/** Puts back each fact that still has the agent's value. Resolves to the ones a person has changed since, which stay. */
async function putBack(dal: ServerDAL, recordId: string, changes: FactChange[]): Promise<FactChange[]> {
  const project = await dal.projects.get(recordId);
  if (!project) return [];
  const stands = (change: FactChange) => isDeepStrictEqual(FACTS[change.field].read(project), change.after);
  const mine = changes.filter(stands);
  if (mine.length === 0) throw new RefusedWrite(409, 'Someone has changed all of this since, so it stays.');
  await saveFacts(dal, project, mine.map(({ field, before }) => ({ field, value: before })));
  return changes.filter((change) => !mine.includes(change));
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
    const kept = facts.length > 0 ? await putBack(dal, row.recordId, facts) : [];
    await tx.update(agentChanges).set({ undoneAt: Date.now(), undoneBy: person.name }).where(eq(agentChanges.id, id));
    return { kept: kept.flatMap(({ field }) => (field === CHANCES_SET ? [] : [FACTS[field].label])) };
  });
}
