import { describe, expect, it } from 'vitest';
import { safeCallbackUrl } from '../safe-callback-url';

// X-06 (D3): sign-in goes back only to a page of this app, never to another site.
describe('safeCallbackUrl', () => {
  it.each([['/pipeline'], ['/pipeline/proj-1/prism?tab=group'], ['/']])('keeps the in-app path %s', (path) => {
    expect(safeCallbackUrl(path)).toBe(path);
  });

  it.each([['https://evil.example'], ['//evil.example'], ['/\\evil.example'], ['/\t/evil.example'], ['/\n/evil.example'], ['/\r/evil.example'], ['/x/..//evil.example/login'], ['/.//evil.example'], ['javascript:alert(1)'], ['pipeline'], [''], [null]])(
    'sends %j to the dashboard',
    (value) => {
      expect(safeCallbackUrl(value)).toBe('/dashboard');
    },
  );
});
