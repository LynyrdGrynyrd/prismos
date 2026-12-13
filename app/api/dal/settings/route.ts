import { NextResponse } from 'next/server';
import { parseBody } from '@/composition/data/api/parse-body';
import { z } from '@/shared/lib/zod';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';

const ALLOWED_SETTINGS_KEYS = new Set(['prismos-migration-done']);
const SettingSchema = z.object({ key: z.string(), value: z.unknown() });

export async function GET(req: Request) {
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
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
  const { error } = await requirePermission(req, 'view:all');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, SettingSchema);
  if ('error' in parsed) return parsed.error;
  const body = parsed.data;
  if (!ALLOWED_SETTINGS_KEYS.has(body.key)) {
    return NextResponse.json({ error: 'Forbidden settings key' }, { status: 403 });
  }
  if (body.key !== 'prismos-migration-done') {
    const { error: forbidden } = await requirePermission(req, 'manage:settings');
    if (forbidden) return forbidden;
  }
  await dal.settings.set(body.key, body.value);
  return NextResponse.json({ ok: true });
}
