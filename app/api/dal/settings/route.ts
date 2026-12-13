import { NextResponse } from 'next/server';
import { createDrizzleDAL } from '@/composition/data/dal-server';
import { parseBody } from '@/composition/data/api/parse-body';
import { z } from '@/shared/lib/zod';
import { getDb } from '@/db/client';
import { requireAuth, requirePermission } from '@/app/api/dal/_helpers';

const ALLOWED_SETTINGS_KEYS = new Set(['prismos-migration-done']);
const SettingSchema = z.object({ key: z.string(), value: z.unknown() });

function getDal() {
  const db = getDb();
  if (!db) return null;
  return createDrizzleDAL(db);
}

export async function GET(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const { searchParams } = new URL(req.url);
  const key = searchParams.get('key');
  if (!key) return NextResponse.json({ error: 'Missing key param' }, { status: 400 });
  if (!ALLOWED_SETTINGS_KEYS.has(key)) {
    return NextResponse.json({ error: 'Forbidden settings key' }, { status: 403 });
  }
  const value = await dal.settings.get(key);
  return NextResponse.json(value);
}

export async function PUT(req: Request) {
  const user = await requireAuth(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const dal = getDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, SettingSchema);
  if ('error' in parsed) return parsed.error;
  const body = parsed.data;
  if (!ALLOWED_SETTINGS_KEYS.has(body.key)) {
    return NextResponse.json({ error: 'Forbidden settings key' }, { status: 403 });
  }
  if (body.key !== 'prismos-migration-done') {
    const { error } = await requirePermission(req, 'manage:settings');
    if (error) return error;
  }
  await dal.settings.set(body.key, body.value);
  return NextResponse.json({ ok: true });
}
