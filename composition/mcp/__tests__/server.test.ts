// @vitest-environment node
import { createMcpHandler } from '@modelcontextprotocol/server';
import { expect, it } from 'vitest';
import { portfolioServer } from '../server';

interface Listed { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } }

// The program over an exported file, and a token that only reads, get this server as it is.
it('offers no tool that changes anything, and says so', async () => {
  const handler = createMcpHandler(() => portfolioServer(() => Promise.reject(new Error('not read')), '1.0.0'));
  const ask = async (method: string, params: object) => {
    const response = await handler.fetch(
      new Request('http://localhost/', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      }),
    );
    return response.text().then((text) => (text.startsWith('{') ? text : /^data: (.*)$/m.exec(text)![1]!));
  };
  const { tools } = (JSON.parse(await ask('tools/list', {})) as Listed).result;
  expect(tools).toHaveLength(6);
  expect(tools.filter(({ annotations }) => !annotations.readOnlyHint)).toEqual([]);
  expect(await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } })).toContain('It cannot change anything.');
});
