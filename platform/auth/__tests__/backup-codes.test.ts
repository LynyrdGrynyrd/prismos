import { describe, expect, it } from 'vitest';
import { generateBackupCodes } from '../backup-codes';

describe('generateBackupCodes', () => {
  // D-26: codes mixed 0/O and 1/l/I, and they are read off paper and typed back.
  it('makes 10 different codes of two groups of five, with no characters that look alike', () => {
    const codes = generateBackupCodes();

    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) {
      expect(code).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
      expect(code).not.toMatch(/[01ilo]/);
    }
  });
});
