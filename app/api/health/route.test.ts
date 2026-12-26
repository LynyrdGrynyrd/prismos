import { describe, expect, it, vi } from 'vitest';

vi.mock('@/platform/runtime/env-check', () => ({
  isDbMode: () => false,
}));

import packageJson from '@/package.json';
import { GET as healthGET } from './route';
import { GET as readyGET } from '@/app/api/ready/route';

describe('runtime health routes', () => {
  it('/api/health returns non-secret runtime diagnostics', async () => {
    const response = await healthGET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: 'ok',
      app: 'prismos',
      version: packageJson.version,
      gitSha: null,
      mode: 'localStorage',
      authEnabled: false,
    });
    expect(body.timestamp).toEqual(expect.any(String));
    expect(JSON.stringify(body)).not.toMatch(/secret|token|password|key/i);
  });

  it('/api/ready returns ready status with the same safe payload shape', async () => {
    const response = await readyGET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.status).toBe('ready');
    expect(body.app).toBe('prismos');
    expect(body.mode).toBe('localStorage');
    // Browser mode has no database to speak of.
    expect(Object.keys(body)).toEqual(Object.keys(await (await healthGET()).json()));
  });
});
