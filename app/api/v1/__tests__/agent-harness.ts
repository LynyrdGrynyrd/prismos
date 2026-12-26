import { call, openRouteDatabase } from '@/app/api/dal/__tests__/route-database';
import { GET as getChanges } from '@/app/api/dal/agent-changes/route';
import { POST as postUndo } from '@/app/api/dal/agent-changes/[id]/undo/route';
import { POST as mcp } from '@/app/api/mcp/route';
import type { ServerDAL } from '@/composition/data/dal-server';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import type { WriteAnswer } from '@/composition/public-api/agent-inputs';
import type { AgentChange } from '@/composition/public-api/undo-change';
import type { Db } from '@/db/client';
import * as schema from '@/db/schema';
import type { PrismProject } from '@/modules/projects/model';
import { createApiToken } from '@/platform/auth/api-tokens';
import type { UserRole } from '@/platform/auth/auth-user';

/** What the tests of an agent's changes share. Each test file mocks the session of the app's own routes itself. */

export const cooper = DEMO_SETS.find((set) => set.projects.some(({ id }) => id === 'proj-robo-picker'))!;
export const ROBO = 'proj-robo-picker';

export interface Result {
  isError?: boolean;
  content: { text: string }[];
  structuredContent: WriteAnswer;
  tools: { name: string; annotations: { readOnlyHint: boolean }; _meta?: object }[];
  instructions: string;
}

/** The database behind the routes, and an agent's and a person's calls to them. Call it once, at the top of `beforeAll`. */
export async function openForAgents() {
  const { db, dal } = await openRouteDatabase();
  return {
    db,
    dal,
    robo: async (): Promise<PrismProject> => (await dal.projects.get(ROBO))!,
    token: async (userId: UserRole, mayWrite = true, name = 'Claude') => (await createApiToken(db, userId, { name, days: 30, mayWrite }))!.token,
  };
}
export type AgentWorld = Awaited<ReturnType<typeof openForAgents>>;

/** One member for each role, Cooper's own projects, and nothing an agent did. */
export async function reset({ db, dal }: { db: Db; dal: ServerDAL }): Promise<void> {
  for (const table of [schema.agentChanges, schema.ideas, schema.projects, schema.portfolios, schema.user]) await db.delete(table);
  for (const role of ['director', 'evaluator', 'viewer']) {
    await db.insert(schema.user).values({ id: role, name: role === 'director' ? 'Dana' : '', email: `${role}@example.test`, role, createdAt: new Date(), updatedAt: new Date() });
  }
  for (const item of cooper.projects) await dal.projects.create(item);
}

export async function ask(bearer: string, method: string, params: object): Promise<Result> {
  const response = await mcp(
    new Request('http://localhost/api/mcp', {
      method: 'POST',
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    }),
  );
  const text = await response.text();
  return (JSON.parse(text.startsWith('{') ? text : /^data: (.*)$/m.exec(text)![1]!) as { result: Result }).result;
}
export const callTool = (bearer: string, name: string, args: object) => ask(bearer, 'tools/call', { name, arguments: args });
/** Whether a tool refused, and in which words. */
export const said = async (result: Promise<Result>) => {
  const { isError, content } = await result;
  return [isError, content[0]!.text];
};

/** A call to one of the write routes, with the project its address names. */
export const send = (handler: (req: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>, bearer: string, body: unknown, id = ROBO, method = 'POST') =>
  handler(
    new Request('http://localhost/api/v1/x', {
      method,
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
export const status = async (response: Promise<Response>) => {
  const answer = await response;
  return [answer.status, ((await answer.json()) as { title?: string }).title];
};

/** One page of what agents changed, and its changes alone. */
export const page = async (query = '') => (await (await call(getChanges, 'GET', `agent-changes${query}`)).json()) as { changes: AgentChange[]; older: boolean };
export const changes = async (query = '') => (await page(query)).changes;
/** What Undo answers: its status, why it refused, and what it left. */
export const undo = async (id: string) => {
  const response = await postUndo(new Request(`http://localhost/api/dal/agent-changes/${id}/undo`, { method: 'POST' }), { params: Promise.resolve({ id }) });
  const { error, kept } = (await response.json()) as { error?: string; kept?: string[] };
  return [response.status, error ?? kept];
};
