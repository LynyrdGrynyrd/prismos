import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_IDEAS } from '@/composition/demo/demo-portfolio';
import { user } from '@/db/schema';
import { listApiTokens } from '@/platform/auth/api-tokens';
import { createDrizzleDAL } from '../dal-server';
import { encodeRecord } from '../db-codec/codec';
import { ideaCodec } from '../db-codec/idea';
import { openOlderDatabase, type OlderDatabase } from './older-database';

const MIGRATION = '0062_add_agent_writes';
const idea = DEMO_IDEAS[0]!;

let older: OlderDatabase;

/** A member's token and an idea, from before a token could write. */
beforeAll(async () => {
  older = await openOlderDatabase(MIGRATION);
  await older.db.insert(user).values({ id: 'u1', name: 'Ana', email: 'ana@example.test', role: 'director', createdAt: new Date(), updatedAt: new Date() });
  await older.insertOlderRow('apiTokens', { id: 't1', userId: 'u1', name: 'Reports', tokenHash: 'h', createdAt: 1, expiresAt: 2 });
  await older.insertOlderRow('ideas', encodeRecord(ideaCodec, idea));
  await older.migrateToCurrent();
});

afterAll(() => older.close());

describe(`migration ${MIGRATION}`, () => {
  it('leaves a token made before it as one that only reads', async () => {
    expect(await listApiTokens(older.db, 'u1')).toMatchObject([{ name: 'Reports', mayWrite: false }]);
  });

  it('keeps an idea submitted before it, by a person', async () => {
    const kept = await createDrizzleDAL(older.db).ideas.list();
    expect(kept).toMatchObject([{ id: idea.id, title: idea.title, submittedBy: idea.submittedBy }]);
    expect(kept[0]).not.toHaveProperty('agent');
  });
});
