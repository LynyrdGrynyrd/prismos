import { NextResponse } from 'next/server';
import { answer } from '@/app/api/dal/_answer';
import { parseBody } from '@/composition/data/api/parse-body';
import * as z from '@/shared/lib/zod';
import { requirePermission } from '@/app/api/dal/_helpers';
import { routeDal } from '@/app/api/dal/_route-dal';
import { MIGRATION_DONE_SETTING } from '@/composition/data/setting-keys';

const ALLOWED_SETTINGS_KEYS = new Set([MIGRATION_DONE_SETTING]);
const SettingSchema = z.object({ key: z.string(), value: z.boolean() });

export const GET = answer(async (req: Request) => {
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
});

export const PUT = answer(async (req: Request) => {
  const { error } = await requirePermission(req, 'manage:settings');
  if (error) return error;
  const dal = routeDal();
  if (!dal) return NextResponse.json({ error: 'DB not configured' }, { status: 503 });
  const parsed = await parseBody(req, SettingSchema);
  if ('error' in parsed) return parsed.error;
  const body = parsed.data;
  if (!ALLOWED_SETTINGS_KEYS.has(body.key)) {
    return NextResponse.json({ error: 'Forbidden settings key' }, { status: 403 });
  }
  await dal.settings.set(body.key, body.value);
  return NextResponse.json({ ok: true });
});
