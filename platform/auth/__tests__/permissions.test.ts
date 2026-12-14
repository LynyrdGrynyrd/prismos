import { describe, expect, it } from 'vitest';
import { allows } from '../permissions';

describe('allows', () => {
  it('lets the one user of localStorage mode do everything', () => {
    expect(allows(null, 'edit:projects')).toBe(true);
    expect(allows(null, 'manage:settings')).toBe(true);
  });

  it('follows the role table in DB mode', () => {
    expect(allows('director', 'manage:settings')).toBe(true);
    expect(allows('evaluator', 'run:prism')).toBe(true);
    expect(allows('evaluator', 'edit:projects')).toBe(false);
    expect(allows('viewer', 'run:prism')).toBe(false);
  });
});
