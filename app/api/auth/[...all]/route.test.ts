// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const seen = vi.hoisted(() => ({ requests: [] as { url: string; body: string; cookie: string | null; type: string | null }[] }));
vi.mock('@/platform/auth/auth', () => ({
  auth: {
    handler: async (req: Request) => {
      seen.requests.push({ url: req.url, body: await req.text(), cookie: req.headers.get('cookie'), type: req.headers.get('content-type') });
      return Response.json({ ok: true });
    },
  },
}));

import { POST } from './route';

const url = 'http://localhost/api/auth/sign-in/email';
const KB = 1024;

// Anyone may post here, signed in or not, and Better Auth reads a body whole.
describe('POST /api/auth', () => {
  beforeEach(() => {
    seen.requests = [];
  });

  it('answers 413 to a body over 64 KB by its Content-Length', async () => {
    const response = await POST(new Request(url, { method: 'POST', body: '{}', headers: { 'content-length': String(64 * KB + 1) } }));
    expect(response.status).toBe(413);
    expect(seen.requests).toEqual([]);
  });

  it('stops reading one that does not say its length', async () => {
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 1000 * KB) return controller.close();
        sent += 16 * KB;
        controller.enqueue(new Uint8Array(16 * KB));
      },
    });
    const response = await POST(new Request(url, { method: 'POST', body, duplex: 'half' } as RequestInit));
    expect(response.status).toBe(413);
    expect(sent).toBeLessThan(200 * KB);
    expect(seen.requests).toEqual([]);
  });

  it('passes any other request on as it came', async () => {
    const response = await POST(
      new Request(url, { method: 'POST', body: '{"email":"a@example.test"}', headers: { 'content-type': 'application/json', cookie: 'session=1' } }),
    );
    expect(response.status).toBe(200);
    expect(await POST(new Request('http://localhost/api/auth/sign-out', { method: 'POST' }))).toHaveProperty('status', 200);
    expect(seen.requests).toEqual([
      { url, body: '{"email":"a@example.test"}', cookie: 'session=1', type: 'application/json' },
      { url: 'http://localhost/api/auth/sign-out', body: '', cookie: null, type: null },
    ]);
  });
});
