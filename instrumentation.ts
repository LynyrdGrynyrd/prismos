import { type Instrumentation } from 'next';

// One JSON line per server error for the host's log search. Headers, cookies and bodies stay out.
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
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
