import { describe, expect, it } from 'vitest';
import { copyToClipboard } from '../clipboard';

describe('copyToClipboard', () => {
  it('returns a boolean (true or false)', async () => {
    // In vitest's jsdom environment, navigator.clipboard is not available,
    // so the function falls back to the legacy path or returns false.
    const result = await copyToClipboard('test text');
    expect(typeof result).toBe('boolean');
  });

  it('does not throw on empty string', async () => {
    await expect(copyToClipboard('')).resolves.not.toThrow();
  });

  it('does not throw on long text', async () => {
    const longText = 'a'.repeat(10000);
    await expect(copyToClipboard(longText)).resolves.not.toThrow();
  });
});
