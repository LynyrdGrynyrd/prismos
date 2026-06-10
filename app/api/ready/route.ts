import { getRuntimeHealth } from '@/lib/runtime-health';

export async function GET() {
  return Response.json(getRuntimeHealth('ready'));
}
