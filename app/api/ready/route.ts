import { getReadiness } from '@/platform/runtime/runtime-health';

export async function GET() {
  const readiness = await getReadiness();
  return Response.json(readiness, { status: readiness.status === 'ready' ? 200 : 503 });
}
