// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as schema from '@/db/schema';
import { claimInvite, createInvite, findOpenInvite, listOpenInvites, recordInviteUser, revokeInvite } from '../invites';

// X-05: a director's invite is a link with a role that works once, for 7 days, until revoked.
const dir = mkdtempSync(path.join(tmpdir(), 'prismos-invites-'));
const client = createClient({ url: `file:${path.join(dir, 'invites.db')}` });
const db = drizzle(client, { schema });
const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-13T12:00:00.000Z');

beforeAll(async () => {
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
});

afterAll(() => {
  client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('invites', () => {
  it('keeps only a hash of the token, a 32-byte base64url string, and expires in 7 days', async () => {
    const invite = await createInvite(db, 'evaluator', null, now);
    expect(invite.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(invite.expiresAt).toBe(now + 7 * DAY);
    const stored = await client.execute('SELECT token FROM inviteTokens');
    expect(stored.rows.map((row) => row['token'])).not.toContain(invite.token);
    expect(await findOpenInvite(db, invite.token, now)).toEqual({ id: invite.id, role: 'evaluator' });
  });

  it('is claimed once: a second sign-up with the same link is refused', async () => {
    const invite = await createInvite(db, 'viewer', null, now);
    expect(await claimInvite(db, invite.token, now)).toEqual({ id: invite.id, role: 'viewer' });
    expect(await claimInvite(db, invite.token, now)).toBeNull();
    expect(await findOpenInvite(db, invite.token, now)).toBeNull();
  });

  it('opens again a minute after a claim whose sign-up never created its user', async () => {
    const invite = await createInvite(db, 'evaluator', null, now);
    expect(await claimInvite(db, invite.token, now)).not.toBeNull();
    expect(await claimInvite(db, invite.token, now + 30_000)).toBeNull();
    expect(await findOpenInvite(db, invite.token, now + 61_000)).toEqual({ id: invite.id, role: 'evaluator' });
    expect((await listOpenInvites(db, now + 61_000)).map((open) => open.id)).toContain(invite.id);
    expect(await claimInvite(db, invite.token, now + 61_000)).not.toBeNull();
  });

  it('stays used once its sign-up has named the user', async () => {
    await client.execute({ sql: 'INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, ?, ?)', args: ['invitee-1', 'Invitee', 'invitee@example.test', now, now] });
    const invite = await createInvite(db, 'viewer', null, now);
    await claimInvite(db, invite.token, now);
    await recordInviteUser(db, invite.token, 'invitee-1');
    expect(await claimInvite(db, invite.token, now + 7 * DAY - 1)).toBeNull();
    expect(await revokeInvite(db, invite.id, now + 61_000)).toBe(false);
  });

  it('refuses an expired, a revoked or an unknown token', async () => {
    const expired = await createInvite(db, 'evaluator', null, now - 8 * DAY);
    const revoked = await createInvite(db, 'evaluator', null, now);
    expect(await revokeInvite(db, revoked.id, now)).toBe(true);
    expect(await claimInvite(db, expired.token, now)).toBeNull();
    expect(await claimInvite(db, revoked.token, now)).toBeNull();
    expect(await claimInvite(db, 'not-a-token', now)).toBeNull();
  });

  it('lists the open invites only, without their tokens', async () => {
    const open = await createInvite(db, 'director', null, now);
    const listed = await listOpenInvites(db, now);
    expect(listed.map((invite) => invite.id)).toContain(open.id);
    expect(listed.every((invite) => !('token' in invite))).toBe(true);
    expect(listed.map((invite) => invite.role).every((role) => role !== undefined)).toBe(true);
    expect(await revokeInvite(db, open.id, now)).toBe(true);
    expect((await listOpenInvites(db, now)).map((invite) => invite.id)).not.toContain(open.id);
    expect(await revokeInvite(db, open.id, now)).toBe(false);
  });
});
