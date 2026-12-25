import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

interface Answer {
  id?: number;
  result?: { structuredContent?: unknown; isError?: boolean; content?: { text: string }[]; tools?: { name: string }[] };
  error?: { message: string };
}

/** Builds the MCP server's one file and talks to it as an agent's app does: JSON lines over its standard input and output. */
export async function startMcpServer(source: string) {
  execFileSync('npm', ['run', '-s', 'build:mcp'], { stdio: 'pipe' });
  const server = spawn(process.execPath, ['dist/prismos-mcp.mjs', source], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = new Map<number, (answer: Answer) => void>();
  createInterface({ input: server.stdout }).on('line', (line) => {
    const answer = JSON.parse(line) as Answer;
    if (answer.id !== undefined) waiting.get(answer.id)?.(answer);
  });
  let last = 0;
  const send = (message: object) => server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const request = (method: string, params: object) =>
    new Promise<Answer>((resolve) => {
      const id = (last += 1);
      waiting.set(id, resolve);
      send({ id, method, params });
    });
  await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } });
  send({ method: 'notifications/initialized' });
  return {
    tools: async () => (await request('tools/list', {})).result?.tools?.map(({ name }) => name) ?? [],
    /** A tool's answer; the text of its error when it refuses. */
    call: async <T>(name: string, args: object = {}): Promise<T> => {
      const { result, error } = await request('tools/call', { name, arguments: args });
      if (error) throw new Error(error.message);
      return (result?.isError ? result.content?.[0]?.text : result?.structuredContent) as T;
    },
    stop: () => server.kill(),
  };
}
