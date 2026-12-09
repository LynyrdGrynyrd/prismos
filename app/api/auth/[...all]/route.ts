import { auth } from '@/platform/auth/auth';
import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';

const handler = auth
  ? toNextJsHandler(auth)
  : {
      GET: () => NextResponse.json({ error: 'Auth not configured' }, { status: 503 }),
      POST: () => NextResponse.json({ error: 'Auth not configured' }, { status: 503 }),
    };

export const { GET, POST } = handler;
