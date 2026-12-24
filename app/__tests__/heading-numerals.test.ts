import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, '..', 'globals.css'), 'utf8');

describe('heading numerals', () => {
  // The display serif's default figures are old-style: "4" hangs below the line in "Gate 4".
  it('uses lining figures in h1 to h3', () => {
    const rule = /h1, h2, h3 \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('font-variant-numeric: lining-nums');
  });
});
