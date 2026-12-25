import { expect, it, vi } from 'vitest';

vi.mock('@/platform/runtime/auth-flag', () => ({ isAuthEnabled: () => true }));

import { createDAL } from '../dal-factory';

// Try again makes the DAL anew: a second one had no versions noted, so every review and scenario save was refused.
it('gives the page one API DAL, with the versions it has read', () => {
  expect(createDAL()).toBe(createDAL());
});
