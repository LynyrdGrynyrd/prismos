import { createMcpHandler } from '@modelcontextprotocol/server';
import { routeDal } from '@/app/api/dal/_route-dal';
import { admit, problem } from '@/app/api/v1/_answer';
import { readBody } from '@/composition/data/api/read-body';
import { portfolioServer } from '@/composition/mcp/server';
import { readPortfolio } from '@/composition/public-api/read-portfolio';
import { WRITES, addWriteTools } from '@/composition/public-api/write-tools';
import { getDb } from '@/db/client';
import { version } from '@/package.json';

/** A question or a change is a tool's name and a few words. */
const BODY_LIMIT = 64 * 1024;

/**
 * The tools `pippin-mcp.mjs` offers over an export, over the team's own data, and for a token that may write
 * the ones that add to it. Each call gets a server of its own, since what it offers depends on the token.
 */
export async function POST(req: Request) {
  const call = await admit(req);
  if ('refused' in call) return call.refused;
  const { caller } = call;
  const body = await readBody(req, BODY_LIMIT);
  if ('error' in body) return body.error;
  // MCP has had no lists of messages since 2025-06-18, and one of a hundred calls would count as one against the limit.
  if (/^\s*\[/.test(body.bytes.toString())) return problem(400, 'Send one message in each request.');
  const mcp = createMcpHandler(() => {
    const read = () => readPortfolio(routeDal()!);
    if (!caller.mayWrite) return portfolioServer(read, version);
    const server = portfolioServer(read, version, WRITES);
    addWriteTools(server, getDb()!, caller);
    return server;
  });
  return mcp.fetch(new Request(req.url, { method: 'POST', headers: req.headers, body: body.bytes }));
}
