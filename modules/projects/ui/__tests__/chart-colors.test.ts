import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Guard: innovation type colors come from `modules/projects/ui/chart-colors.ts` only.
 * Four hand-kept maps once painted Transformational purple on one chart and green
 * on the next. A map keyed by a type name with a hex value is a new copy.
 */
const ROOT = join(__dirname, '..', '..', '..', '..');
const TYPE_COLOR_ENTRY = /\b(incremental|adjacent|transformational|radical)['"]?\s*:\s*['"](#|bg-)/i;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

describe('innovation type colors', () => {
  it('are defined once, in chart-colors.ts', () => {
    const copies = ['app', 'modules', 'composition', 'shared'].flatMap((dir) => sourceFiles(join(ROOT, dir)))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, i) => (TYPE_COLOR_ENTRY.test(line) ? [`${relative(ROOT, file)}:${i + 1}`] : [])),
      );
    expect(copies).toEqual([]);
  });
});
