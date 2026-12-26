import { RefusedWrite, TooManyToday } from '@/composition/data/api/refused-write';
import { readJson } from '@/composition/data/api/parse-body';
import { NoSuchProject } from '@/composition/mcp/portfolio-answers';
import type { WriteAnswer } from '@/composition/public-api/agent-inputs';
import { told } from '@/composition/public-api/write-tools';
import { getDb, type Db } from '@/db/client';
import type { ApiCaller } from '@/platform/auth/api-tokens';
import type * as z from '@/shared/lib/zod';
import { NO_STORE, admit, problem } from './_answer';

const BODY_LIMIT = 64 * 1024;

/** One endpoint that writes: checks the token and the body, then answers `made`, 201 for something added, or 200 when the same call was made before. */
export async function apiWrite<S extends z.ZodType>(req: Request, schema: S, write: (db: Db, caller: ApiCaller, input: z.output<S>) => Promise<WriteAnswer>, made = 201): Promise<Response> {
  const call = await admit(req);
  if ('refused' in call) return call.refused;
  const body = await readJson(req, BODY_LIMIT);
  if ('error' in body) return body.error.status === 413 ? problem(413, 'The body is too large.') : problem(400, 'The body is not JSON.');
  const input = schema.safeParse(body.json);
  if (!input.success) return problem(400, input.error.issues.map(({ path, message }) => (path.length > 0 ? `${path.join('.')}: ${message}` : message)).join('; '));
  try {
    const answer = await told(write(getDb()!, call.caller, input.data));
    return Response.json(answer, { status: answer.repeated ? 200 : made, headers: NO_STORE });
  } catch (error) {
    if (error instanceof TooManyToday) return problem(429, error.message, { 'retry-after': String(error.retryAfter) });
    if (error instanceof RefusedWrite) return problem(error.status, error.message);
    if (error instanceof NoSuchProject) return problem(404, error.message);
    // `told` has logged any other, and left it words that quote nothing.
    return problem(500, (error as Error).message);
  }
}
