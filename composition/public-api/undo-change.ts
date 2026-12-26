import { isDeepStrictEqual } from 'node:util';
import { desc, eq } from 'drizzle-orm';
import { RefusedWrite } from '@/composition/data/api/refused-write';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import type { Db } from '@/db/client';
import { agentChanges } from '@/db/schema';
import { hasPermission, type UserRole } from '@/platform/auth/permissions';
import { AGENT_TOOLS, saveEdit, type AgentTool, type FieldChange } from './agent-writes';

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
    changes: JSON.parse(row.changes) as FieldChange[],
    mayUndo: row.undoneBy === null && mayUndo(role, made),
  }));
}
export type AgentChange = Awaited<ReturnType<typeof listChanges>>[number];

/** Takes back what was added. A person's work on it since keeps it there; one they removed is gone as asked. */
async function takeOut(dal: ServerDAL, recordId: string, { field, after: added }: FieldChange): Promise<void> {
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

/** Undoes one change of an agent, for a person who may do the same by hand. Undone already, it does nothing. */
export async function undoChange(db: Db, id: string, person: { name: string; role: UserRole }): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(agentChanges).where(eq(agentChanges.id, id));
    if (!row) throw new RefusedWrite(404, 'Not found');
    if (!mayUndo(person.role, row.tool)) throw new RefusedWrite(403, 'Your role cannot undo this');
    if (row.undoneAt !== null) return;
    const dal = createDrizzleDAL(tx);
    for (const change of JSON.parse(row.changes) as FieldChange[]) await takeOut(dal, row.recordId, change);
    await tx.update(agentChanges).set({ undoneAt: Date.now(), undoneBy: person.name }).where(eq(agentChanges.id, id));
  });
}
