import { createMcpHandler } from '@modelcontextprotocol/server';
import { routeDal } from '@/app/api/dal/_route-dal';
import { refusal } from '@/app/api/v1/_answer';
import { readBody } from '@/composition/data/api/read-body';
import { portfolioServer } from '@/composition/mcp/server';
import { readPortfolio } from '@/composition/public-api/read-portfolio';
import { version } from '@/package.json';

/** A question is a tool's name and a few words. */
const BODY_LIMIT = 64 * 1024;

/** The same tools `prismos-mcp.mjs` offers over an export, over the team's own data. Nothing is kept between calls. */
const mcp = createMcpHandler(() => portfolioServer(() => readPortfolio(routeDal()!), version));

export async function POST(req: Request) {
  const refused = await refusal(req);
  if (refused) return refused;
  const body = await readBody(req, BODY_LIMIT);
  if ('error' in body) return body.error;
  return mcp.fetch(new Request(req.url, { method: 'POST', headers: req.headers, body: body.bytes }));
}
