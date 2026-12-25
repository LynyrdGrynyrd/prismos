import { routeDal } from '@/app/api/dal/_route-dal';
import { NoSuchProject, type PortfolioData } from '@/composition/mcp/portfolio-answers';
import { PortfolioUnreadable, readPortfolio } from '@/composition/public-api/read-portfolio';
import { getDb } from '@/db/client';
import { countApiCall } from '@/platform/auth/api-tokens';

const NO_STORE = { 'cache-control': 'no-store' };

/** An error as RFC 9457 writes one. */
export function problem(status: number, title: string, headers: Record<string, string> = {}): Response {
  return Response.json({ title, status }, { status, headers: { ...NO_STORE, ...headers, 'content-type': 'application/problem+json' } });
}

/** The answer to a call without a working token, or null for one that may go on. In browser mode the server holds no data, so there is no API. */
export async function refusal(req: Request): Promise<Response | null> {
  const db = getDb();
  if (!db) return problem(404, 'This PrismOS keeps its data in the browser, so it has no API.');
  const use = await countApiCall(db, req.headers.get('authorization'));
  if (use === 'unknown') return problem(401, 'Send a working token: Authorization: Bearer prismos_…', { 'www-authenticate': 'Bearer' });
  return use === 'ok' ? null : problem(429, 'Too many calls this minute.', { 'retry-after': String(use.retryAfter) });
}

/** One read-only endpoint: checks the token, reads the portfolio and answers with what `make` takes from it. */
export async function apiAnswer(req: Request, make: (data: PortfolioData) => object): Promise<Response> {
  try {
    const refused = await refusal(req);
    if (refused) return refused;
    const { data, asOf } = await readPortfolio(routeDal()!);
    return Response.json({ asOf, ...make(data) }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof NoSuchProject) return problem(404, error.message);
    if (error instanceof PortfolioUnreadable) return problem(500, error.message);
    throw error;
  }
}

/** The query of a URL as plain values, for its schema. */
export const queryOf = (req: Request): Record<string, string> => Object.fromEntries(new URL(req.url).searchParams);
