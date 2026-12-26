// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { ProjectAnswerSchema, ProjectsAnswerSchema, PromptAnswerSchema, ReviewsAnswerSchema, RisksAnswerSchema, SummaryAnswerSchema } from '@/composition/mcp/portfolio-answers';
import * as schema from '@/db/schema';
import { CALLS_PER_MINUTE, TOKENS_PER_MEMBER, countApiCall, createApiToken, listApiTokens, revokeApiToken } from '@/platform/auth/api-tokens';
import { removeMember } from '@/platform/auth/members';

const dir = mkdtempSync(path.join(tmpdir(), 'pippin-api-'));
const client = createClient({ url: `file:${path.join(dir, 'api.db')}` });
const db = drizzle(client, { schema });
const configured = vi.hoisted(() => ({ on: true }));
vi.mock('@/db/client', () => ({ getDb: () => (configured.on ? db : null) }));

import { POST as mcp } from '@/app/api/mcp/route';
import { GET as gateReviews } from '../gate-reviews/route';
import { GET as openapi } from '../openapi.json/route';
import { GET as portfolio } from '../portfolio/route';
import { GET as projects } from '../projects/route';
import { GET as project } from '../projects/[id]/route';
import { GET as prompt } from '../projects/[id]/scoring-prompt/route';
import { GET as risks } from '../risks/route';

const cooper = DEMO_SETS.find((set) => set.projects.some(({ id }) => id === 'proj-robo-picker'))!;
let token = '';
const call = (url: string, authorization = `Bearer ${token}`) => new Request(`http://localhost/api/v1/${url}`, { headers: { authorization } });
const one = (id: string) => project(call(`projects/${encodeURIComponent(id)}`), { params: Promise.resolve({ id }) });
const addMember = (id: string, role: string) => db.insert(schema.user).values({ id, name: id, email: `${id}@example.test`, role, createdAt: new Date(), updatedAt: new Date() });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  await addMember('director', 'director');
  const dal = createDrizzleDAL(db);
  for (const item of cooper.projects) await dal.projects.create(item);
});
beforeEach(async () => {
  configured.on = true;
  await db.delete(schema.apiTokens);
  token = (await createApiToken(db, 'director', { name: 'Test', days: 30 }))!.token;
});
afterAll(() => {
  client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('the API', () => {
  it('answers each endpoint in the shape its description gives', async () => {
    const answers = [
      [await portfolio(call('portfolio')), SummaryAnswerSchema],
      [await projects(call('projects?status=active')), ProjectsAnswerSchema],
      [await one('proj-robo-picker'), ProjectAnswerSchema],
      [await prompt(call('projects/proj-robo-picker/scoring-prompt'), { params: Promise.resolve({ id: 'proj-robo-picker' }) }), PromptAnswerSchema],
      [await risks(call('risks')), RisksAnswerSchema],
      [await gateReviews(call('gate-reviews')), ReviewsAnswerSchema],
    ] as const;
    for (const [response, shape] of answers) {
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
      const { asOf, ...rest } = (await response.json()) as { asOf: string };
      expect(Date.now() - Date.parse(asOf)).toBeLessThan(60_000);
      expect(shape.strict().safeParse(rest).error).toBeUndefined();
    }
    expect(Object.keys(((await openapi().json()) as { paths: object }).paths)).toEqual(['/portfolio', '/projects', '/projects/{id}', '/projects/{id}/scoring-prompt', '/risks', '/gate-reviews', '/ideas', '/projects/{id}/risks', '/projects/{id}/ai-scores']);
  });

  it('adds the reason of a Kill and a project’s version as optional texts, so a client built on the lists of statuses and decisions still reads every answer', async () => {
    type Shape = { properties: Record<string, { items: Shape; enum?: string[] }>; required: string[] };
    const { paths } = (await openapi().json()) as { paths: Record<string, { get: { responses: { 200: { content: { 'application/json': { schema: Shape } } } } } }> };
    const recordOf = (path: string, list: string) => paths[path]!.get.responses[200].content['application/json'].schema.properties[list]!.items;
    const project = recordOf('/projects', 'projects');
    const review = recordOf('/gate-reviews', 'gateReviews');
    for (const { properties, required } of [project, review]) {
      expect(properties['killReason']).toEqual({ type: ['string', 'null'], description: expect.any(String) });
      expect(required).not.toContain('killReason');
    }
    expect(project.required).not.toContain('version');
    expect(project.properties['status']!.enum).toEqual(['active', 'on-hold', 'killed', 'completed', 'red-flag']);
    expect(review.properties['decision']!.enum).toEqual(['go', 'conditional-go', 'kill', 'hold', 'recycle']);
  });

  it('adds what an agent reads before it changes a project as optional too', async () => {
    type Shape = { properties: Record<string, Shape>; items?: Shape; required: string[] };
    const { paths } = (await openapi().json()) as { paths: Record<string, { get: { responses: { 200: { content: { 'application/json': { schema: Shape } } } } } }> };
    const one = paths['/projects/{id}']!.get.responses[200].content['application/json'].schema.properties['project']!;
    const added = ['version', 'startDate', 'targetLaunchDate', 'chancesEntered'];
    expect(Object.keys(one.properties)).toEqual(expect.arrayContaining(added));
    expect(one.required.filter((field) => added.includes(field))).toEqual([]);
    expect(one.properties['costs']!.items!.required).toEqual(['name', 'estimate']);
  });

  it("gives Cooper's Robo-Picker its $1,112,500", async () => {
    expect(await (await one('proj-robo-picker')).json()).toMatchObject({ project: { ecv: 1_112_500 } });
  });

  it('refuses a missing, wrong, revoked or expired token alike', async () => {
    const { id, token: revoked } = (await createApiToken(db, 'director', { name: 'Old', days: 30 }))!;
    expect(await revokeApiToken(db, 'director', id)).toBe(true);
    const { token: expired } = (await createApiToken(db, 'director', { name: 'Past', days: 30 }, Date.now() - 31 * 86_400_000))!;
    for (const authorization of ['', 'Bearer nonsense', `Bearer pippin_${'a'.repeat(43)}`, `Bearer ${revoked}`, `Bearer ${expired}`]) {
      const response = await projects(call('projects', authorization));
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toBe('Bearer');
      expect(response.headers.get('content-type')).toBe('application/problem+json');
    }
  });

  it('ends a member’s tokens when the member is removed', async () => {
    await addMember('leaver', 'viewer');
    const theirs = `Bearer ${(await createApiToken(db, 'leaver', { name: 'Mine', days: 365 }))!.token}`;
    expect((await risks(call('risks', theirs))).status).toBe(200);
    expect(await removeMember(db, 'director', 'leaver')).toBe('done');
    expect((await risks(call('risks', theirs))).status).toBe(401);
  });

  it('stops a token at its limit, says how long to wait, and lets it go on after', async () => {
    const bearer = `Bearer ${token}`;
    const start = Date.now();
    for (let i = 0; i < CALLS_PER_MINUTE; i++) expect(await countApiCall(db, bearer, start + i)).toMatchObject({ userId: 'director' });
    const response = await projects(call('projects'));
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(50);
    expect(await countApiCall(db, bearer, start + 60_001)).toMatchObject({ userId: 'director', tokenName: 'Test', mayWrite: false });
  });

  it('names what it does not know: a project, a query', async () => {
    const missing = await one('Nothing');
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ title: expect.stringContaining('No project is called “Nothing”') });
    expect((await projects(call('projects?status=alive'))).status).toBe(400);
    expect((await projects(call('projects?sort=name'))).status).toBe(400);
  });

  it('answers nothing rather than leave out a record it cannot read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(async () => {
      error.mockRestore();
      await db.update(schema.projects).set({ stage: 'discovery' }).where(eq(schema.projects.stage, 'nowhere'));
    });
    await db.update(schema.projects).set({ stage: 'nowhere' }).where(eq(schema.projects.id, cooper.projects.at(-1)!.id));
    const response = await projects(call('projects'));
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ title: expect.stringMatching(/^1 stored record could not be read/) });
  });

  it('is not there in browser mode, where the server holds no data', async () => {
    configured.on = false;
    expect((await projects(call('projects'))).status).toBe(404);
    expect(openapi().status).toBe(404);
  });
});

describe('a member’s tokens', () => {
  it('are their own: another member sees and revokes none of them, and nobody sees a hash', async () => {
    await addMember('other', 'evaluator');
    const [mine] = await listApiTokens(db, 'director');
    expect(Object.keys(mine!)).toEqual(['id', 'name', 'mayWrite', 'createdAt', 'expiresAt', 'lastUsedAt']);
    expect(await listApiTokens(db, 'other')).toEqual([]);
    expect(await revokeApiToken(db, 'other', mine!.id)).toBe(false);
    expect((await client.execute('select * from apiTokens')).rows.some((row) => JSON.stringify(row).includes(token))).toBe(false);
  });

  it(`stop at ${TOKENS_PER_MEMBER}`, async () => {
    for (let i = 1; i < TOKENS_PER_MEMBER; i++) await createApiToken(db, 'director', { name: `${i}`, days: 30 });
    expect(await createApiToken(db, 'director', { name: 'One more', days: 30 })).toBeNull();
  });
});

describe('the MCP address', () => {
  const ask = (method: string, params: object, authorization = `Bearer ${token}`) =>
    mcp(
      new Request('http://localhost/api/mcp', {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      }),
    );
  /** The answer, sent as JSON or as one event. */
  const read = async (response: Response) => {
    const text = await response.text();
    return JSON.parse(text.startsWith('{') ? text : /^data: (.*)$/m.exec(text)![1]!) as { result: { structuredContent?: { project: { ecv: number } }; isError?: boolean; content?: { text: string }[] } };
  };

  it('answers a tool call with the same numbers', async () => {
    const response = await ask('tools/call', { name: 'get_project', arguments: { project: 'proj-robo-picker' } });
    expect(response.status).toBe(200);
    expect((await read(response)).result.structuredContent?.project.ecv).toBe(1_112_500);
  });

  it('takes no call without a token', async () => {
    expect((await ask('tools/list', {}, '')).status).toBe(401);
  });

  it('never quotes a failed query to the agent', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    onTestFinished(async () => {
      error.mockRestore();
      await client.execute('alter table ideas_gone rename to ideas');
    });
    await client.execute('alter table ideas rename to ideas_gone');
    const { result } = await read(await ask('tools/call', { name: 'list_risks', arguments: {} }));
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toBe('The server could not read the portfolio.');
  });
});
