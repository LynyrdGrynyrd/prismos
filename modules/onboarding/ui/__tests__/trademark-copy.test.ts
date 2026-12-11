import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guard (U-15): UI copy writes "stage-gate process" in lowercase. Comments, citation
 * titles (`text:` lines) and the trademark notices keep the published capitals.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe('stage-gate wording', () => {
  it('is lowercase in UI copy', () => {
    const hits = ['app', 'modules', 'composition'].flatMap((dir) =>
      sourceFiles(join(ROOT, dir)).flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .map((line, i) => ({ line: line.trim(), at: `${relative(ROOT, file)}:${i + 1}` }))
          .filter(({ line }) => !/^(\*|\/\/|\/\*|text:)/.test(line) && !/registered|trademark|&reg;/.test(line))
          .filter(({ line }) => (line.match(/stage[- ]gate/gi) ?? []).some((m) => m !== m.toLowerCase()))
          .map(({ at }) => at),
      ),
    );
    expect(hits).toEqual([]);
  });
});
