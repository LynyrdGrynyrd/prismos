import { describe, expect, it } from 'vitest';
import { errorDetails } from '../error-details';

describe('errorDetails', () => {
  it('says which build failed, where, when, in what browser and how', () => {
    window.history.replaceState(null, '', '/pipeline/proj-1?tour=2');
    const error = Object.assign(new TypeError('boom'), { digest: '123', stack: 'TypeError: boom\n    at x.js:1' });
    const text = errorDetails(error, new Date('2026-12-24T10:00:00Z'));
    expect(text.split('\n')).toEqual([
      'PrismOS 0.4.0',
      'Page: /pipeline/proj-1',
      'Time: 2026-12-24T10:00:00.000Z',
      `Browser: ${navigator.userAgent}`,
      'Error: TypeError: boom',
      'Digest: 123',
      '    at x.js:1',
    ]);
    window.history.replaceState(null, '', '/');
  });

  it('reads anything that was thrown', () => {
    expect(errorDetails('just a string')).toContain('Error: just a string');
    expect(errorDetails(undefined)).toContain('Error: undefined');
  });
});
