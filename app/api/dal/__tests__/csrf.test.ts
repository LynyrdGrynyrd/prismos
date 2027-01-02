// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readJson } from '@/composition/data/api/parse-body';

vi.mock('@/platform/auth/auth-session', () => ({
  getAuthenticatedUser: vi.fn(async () => ({ userId: 'u1', name: 'Dana', role: 'director' })),
}));

import { requirePermission, requireSameOrigin } from '../_helpers';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('DAL CSRF checks', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'refuses %s when Sec-Fetch-Site is same-site or cross-site',
    async (method) => {
      for (const fetchSite of ['same-site', 'cross-site']) {
        const req = new Request('http://localhost/api/dal/projects', {
          method,
          headers: { 'sec-fetch-site': fetchSite },
        });
        const result = await requirePermission(req, 'edit:projects');
        expect(result.error?.status).toBe(403);
        expect(await result.error?.json()).toEqual({ error: 'Cross-origin request refused' });
      }
    },
  );

  it.each(['https://staging.example.test', 'null'])(
    'refuses mutations from disallowed Origin %s and ignores X-Forwarded-Host',
    async (origin) => {
      const req = new Request('https://pippin.example.test/api/dal/invites', {
        method: 'POST',
        headers: {
          origin,
          'x-forwarded-host': 'staging.example.test',
        },
      });
      const result = await requirePermission(req, 'manage:users');
      expect(result.error?.status).toBe(403);
    },
  );

  it('allows mutations from matching req.url origin or BETTER_AUTH_URL origin with same-origin Sec-Fetch-Site', async () => {
    vi.stubEnv('BETTER_AUTH_URL', 'https://pippin.example.test');
    const localReq = new Request('http://127.0.0.1:3000/api/dal/projects', {
      method: 'POST',
      headers: { origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'same-origin' },
    });
    expect((await requirePermission(localReq, 'edit:projects')).error).toBeNull();

    const proxiedReq = new Request('http://127.0.0.1:3000/api/dal/projects', {
      method: 'PATCH',
      headers: { origin: 'https://pippin.example.test', 'sec-fetch-site': 'same-origin' },
    });
    expect((await requirePermission(proxiedReq, 'edit:projects')).error).toBeNull();
  });

  it('does not block GET requests carrying cross-origin headers', () => {
    const req = new Request('https://pippin.example.test/api/dal/projects', {
      method: 'GET',
      headers: { origin: 'https://other.example.test', 'sec-fetch-site': 'cross-site' },
    });
    expect(requireSameOrigin(req)).toBeNull();
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', null])(
    'rejects readJson with Content-Type %s as HTTP 415',
    async (contentType) => {
      const req = new Request('http://localhost/api/dal/projects', {
        method: 'POST',
        body: '{}',
        ...(contentType === null ? {} : { headers: { 'content-type': contentType } }),
      });
      const result = await readJson(req);
      expect('error' in result).toBe(true);
      if ('error' in result) expect(result.error.status).toBe(415);
    },
  );

  it('accepts readJson with application/json charset parameter', async () => {
    const req = new Request('http://localhost/api/dal/projects', {
      method: 'POST',
      body: JSON.stringify({ ok: true }),
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
    expect(await readJson(req)).toEqual({ json: { ok: true } });
  });
});
