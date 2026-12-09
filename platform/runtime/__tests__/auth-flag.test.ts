import { afterEach, describe, expect, it, vi } from 'vitest';

import { isAuthEnabled } from '../auth-flag';

describe('isAuthEnabled', () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['true', true],
    ['false', false],
    ['1', false],
    ['', false],
  ])('NEXT_PUBLIC_AUTH_ENABLED=%j gives %s', (value, expected) => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', value);
    expect(isAuthEnabled()).toBe(expected);
  });

  it('is off when the variable is unset', () => {
    expect(isAuthEnabled()).toBe(false);
  });
});
