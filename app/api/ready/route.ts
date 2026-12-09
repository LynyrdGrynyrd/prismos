import { getRuntimeHealth } from '@/platform/runtime/runtime-health';

export async function GET() {
  return Response.json(getRuntimeHealth('ready'));
}
