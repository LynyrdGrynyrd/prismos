import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, matchesGlob, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import packageJson from '@/package.json';

const ROOT = join(__dirname, '..', '..');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const listed = (file: string) => packageJson.sideEffects.some((glob) => matchesGlob(relative(ROOT, file), glob.replace(/^\.\//, '')));

// package.json's sideEffects lets the bundler skip a module nobody uses by name (3 KB on every page).
// A module that is imported for what it does must be on the list, or it silently does nothing in a build.
describe('modules with side effects', () => {
  it('are listed in package.json when they are imported without a name', () => {
    const missing = ['app', 'modules', 'composition', 'shared', 'platform', 'db'].flatMap((dir) =>
      sources(join(ROOT, dir)).flatMap((file) =>
        [...readFileSync(file, 'utf8').matchAll(/^import '([./@][^']+)';/gm)]
          .map((m) => m[1]!)
          .filter((path) => path.startsWith('.') || path.startsWith('@/'))
          .map((path) => (path.startsWith('@/') ? join(ROOT, path.slice(2)) : resolve(file, '..', path)))
          .filter((target) => !listed(existsSync(target) ? target : `${target}.ts`))
          .map((target) => `${relative(ROOT, file)} imports ${relative(ROOT, target)}`),
      ),
    );
    expect(missing).toEqual([]);
  });

  it('include the file that turns off Zod’s eval probe', () => {
    expect(listed(join(ROOT, 'shared/lib/zod.ts'))).toBe(true);
  });
});
