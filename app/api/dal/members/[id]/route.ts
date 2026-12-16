import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { getDb } from '@/db/client';
import { requirePermission } from '@/app/api/dal/_helpers';
import { removeMember, setMemberRole } from '@/platform/auth/members';
import { RoleRequestSchema } from '@/platform/auth/auth-user';

/** A member's new role (D-19), for a director; never their own, so a director always remains. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (id === user.userId) return NextResponse.json({ error: 'You cannot change your own role.' }, { status: 409 });
  const body = await parseBody(req, RoleRequestSchema);
  if ('error' in body) return body.error;
  if (!(await setMemberRole(db, id, body.data.role))) return NextResponse.json({ error: 'No member has that id' }, { status: 404 });
  return NextResponse.json({ ok: true });
}

/** Removes a member (D-19), for a director; never themselves. Their sessions end with the account. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requirePermission(req, 'manage:users');
  if (error) return error;
  const db = getDb();
  if (!db) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { id } = await params;
  if (id === user.userId) return NextResponse.json({ error: 'You cannot remove yourself.' }, { status: 409 });
  if (!(await removeMember(db, id))) return NextResponse.json({ error: 'No member has that id' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
