import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sha256FallbackHex, sha256Hex } from '../sha256';

const VECTORS = [
  '',
  'abc',
  'pippin:capacity:u1',
  'a'.repeat(55),
  'a'.repeat(56),
  'a'.repeat(64),
  'a'.repeat(120),
  'café — 日本語',
];

const expected = (input: string) => createHash('sha256').update(input, 'utf8').digest('hex');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sha256Hex', () => {
  it.each(VECTORS)('matches node:crypto for %j in fallback mode', (input) => {
    const bytes = new TextEncoder().encode(input);
    expect(sha256FallbackHex(bytes)).toBe(expected(input));
  });

  it('matches node:crypto when crypto.subtle is unavailable on plain HTTP', async () => {
    vi.stubGlobal('crypto', undefined);
    const bytes = new TextEncoder().encode('pippin:capacity:u1');
    expect(await sha256Hex(bytes)).toBe(expected('pippin:capacity:u1'));
  });

  it('matches node:crypto when crypto.subtle is available', async () => {
    const bytes = new TextEncoder().encode('pippin:capacity:u1');
    expect(await sha256Hex(bytes)).toBe(expected('pippin:capacity:u1'));
  });
});
