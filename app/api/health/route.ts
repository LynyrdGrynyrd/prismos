import { isDbMode } from '@/db/client';

export async function GET() {
  return Response.json({
    status: 'ok',
    mode: isDbMode() ? 'db' : 'localStorage',
  });
}
