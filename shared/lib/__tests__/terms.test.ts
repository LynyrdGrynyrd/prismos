import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TERMS } from '../terms';

const glossary = readFileSync(join(__dirname, '..', '..', '..', 'GLOSSARY.md'), 'utf8');

describe('the terms the screens define', () => {
  it('are the glossary section of that name, word for word', () => {
    const section = glossary.split('## Terms the screens define\n')[1]?.split('\n## ')[0] ?? '';
    const listed = [...section.matchAll(/^- \*\*(.+?)\*\*: (.+)$/gm)].map((m) => [m[1], m[2]]);
    expect(listed).toEqual(Object.entries(TERMS));
  });

  it('are one sentence each', () => {
    for (const [term, definition] of Object.entries(TERMS)) {
      expect(definition, term).toMatch(/^[A-Z][^.]*\.$/);
    }
  });
});
