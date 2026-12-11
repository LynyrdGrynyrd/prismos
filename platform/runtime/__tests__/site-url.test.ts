import { afterEach, describe, expect, it, vi } from 'vitest';

import { siteUrl } from '../site-url';

describe('siteUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('uses PRISMOS_SITE_URL when it is an http(s) URL', () => {
    vi.stubEnv('PRISMOS_SITE_URL', 'https://demo.example.com');
    expect(siteUrl().href).toBe('https://demo.example.com/');
  });

  it.each([[undefined], ['']])('falls back to localhost, silently, when the variable is %j', (value) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    if (value !== undefined) vi.stubEnv('PRISMOS_SITE_URL', value);
    expect(siteUrl().href).toBe('http://localhost:3000/');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each([['demo.example.com'], ['localhost:3000'], ['ftp://demo.example.com']])(
    'logs %j and falls back to localhost instead of failing every page',
    (value) => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('PRISMOS_SITE_URL', value);
      expect(siteUrl().href).toBe('http://localhost:3000/');
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(String(consoleError.mock.calls[0]?.[0])).toContain(value);
    },
  );
});
