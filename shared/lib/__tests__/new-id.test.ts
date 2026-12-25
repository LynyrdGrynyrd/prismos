import { afterEach, describe, expect, it, vi } from 'vitest';
import * as z from '@/shared/lib/zod';
import { newId } from '../new-id';

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('makes a different UUID each time', () => {
    const ids = Array.from({ length: 1_000 }, newId);
    expect(z.array(z.uuidv4()).safeParse(ids).success).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('needs nothing a browser keeps from a page on plain http', () => {
    const { getRandomValues } = crypto;
    vi.stubGlobal('crypto', { getRandomValues: getRandomValues.bind(crypto) });
    expect(newId()).toHaveLength(36);
  });
});
