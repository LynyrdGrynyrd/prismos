import { isDeepStrictEqual } from 'node:util';
import { desc, eq } from 'drizzle-orm';
import { RefusedWrite } from '@/composition/data/api/refused-write';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';
import { agentChanges } from '@/db/schema';
import { hasPermission, type UserRole } from '@/platform/auth/permissions';
import { AGENT_TOOLS, saveEdit, saveFacts, shown, type AgentTool, type FactChange, type FieldChange } from './agent-writes';
import { CHANCES_SET, FACTS } from './project-facts';

/** Whether a role may do by hand what taking this tool's change back does. */
const mayUndo = (role: UserRole, tool: string) => hasPermission(role, AGENT_TOOLS[tool as AgentTool].undoTakes);

/** The most changes a list shows, the latest first. */
const LISTED = 50;

/** What agents changed, in one record or in all of them, and whether this role may take each back. */
export async function listChanges(db: Db, role: UserRole, recordId?: string) {
  const { id, at, memberName, tokenName, recordName, changes, undoneBy, tool } = agentChanges;
  const rows = await db
    .select({ id, at, memberName, tokenName, recordName, changes, undoneBy, tool })
    .from(agentChanges)
    .where(recordId === undefined ? undefined : eq(agentChanges.recordId, recordId))
    .orderBy(desc(at))
    .limit(LISTED);
  return rows.map(({ tool: made, ...row }) => ({
    ...row,
    changes: shown(row.changes),
    mayUndo: row.undoneBy === null && mayUndo(role, made),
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
  const risk = project?.risks?.find(({ id }) => id === added.id);
  if (!project || !risk) return;
  if (!isDeepStrictEqual(risk, added)) throw new RefusedWrite(409, 'Someone has changed this risk since, so it stays.');
  await saveEdit(dal, project, { ...project, risks: project.risks!.filter((other) => other !== risk) });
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
export function undoChange(db: Db, id: string, person: { name: string; role: UserRole }): Promise<{ kept: string[] }> {
  return db.transaction(async (tx) => {
    const [row] = await tx.select().from(agentChanges).where(eq(agentChanges.id, id));
    if (!row) throw new RefusedWrite(404, 'Not found');
    if (!mayUndo(person.role, row.tool)) throw new RefusedWrite(403, 'Your role cannot undo this');
    if (row.undoneAt !== null) return { kept: [] };
    const dal = createDrizzleDAL(tx);
    const facts: FactChange[] = [];
    for (const change of JSON.parse(row.changes) as FieldChange[]) {
      if (change.field === 'idea' || change.field === 'risk') await takeOut(dal, row.recordId, change);
      else facts.push(change);
    }
    const kept = facts.length > 0 ? await putBack(dal, row.recordId, facts) : [];
    await tx.update(agentChanges).set({ undoneAt: Date.now(), undoneBy: person.name }).where(eq(agentChanges.id, id));
    return { kept: kept.flatMap(({ field }) => (field === CHANCES_SET ? [] : [FACTS[field].label])) };
  });
}
