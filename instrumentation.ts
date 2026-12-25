import { type Instrumentation } from 'next';
import { leaveOutValues } from '@/db/query-error';

// Next awaits register() before the server answers (instrumentation.md), so a DB-mode server never
// serves an unchecked environment or an unmigrated database.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { prepareDbMode } = await import('@/platform/runtime/db-startup');
    await prepareDbMode();
  }
}

// One JSON line per server error for the host's log search. Headers, cookies, bodies and a failed
// query's values stay out.
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  leaveOutValues(err);
  const digest = typeof err === 'object' && err !== null && 'digest' in err ? String(err.digest) : undefined;
  console.error(
    JSON.stringify({
      route: context.routePath,
      routeType: context.routeType,
      ...(digest === undefined ? {} : { digest }),
      message: err instanceof Error ? err.message : String(err),
    }),
  );
};
