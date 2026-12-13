import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__') return [];
    if (statSync(path).isDirectory()) return pages(path);
    return name === 'page.tsx' ? [path] : [];
  });
}

describe('page titles', () => {
  it('end in " | PrismOS" on every page', () => {
    const titles = pages('app').flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/title: ['`]([^'`]+)['`]/g)].map((m) => ({ file, title: m[1] ?? '' })),
    );
    expect(titles.length).toBeGreaterThan(10);
    expect(titles.filter(({ title }) => !title.endsWith(' | PrismOS'))).toEqual([]);
  });
});
