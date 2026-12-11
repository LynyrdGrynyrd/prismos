import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** G-13: the label is "Eco-design" everywhere; "Eco-Stage-Gate" (a trademarked name's variant) never reaches the UI. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__' || name === 'node_modules') return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe('UI copy (G-13)', () => {
  it('never says Eco-Stage-Gate', () => {
    const roots = ['app', 'modules', 'shared', 'composition', 'platform'];
    // UI files: every .tsx, plus anything under app/ or a ui/ folder. A model's JSDoc may cite the paper by its title.
    const ui = roots.flatMap(sources).filter((file) => file.endsWith('.tsx') || /^app\/|\/ui\//.test(file));
    expect(ui.length).toBeGreaterThan(50);
    expect(ui).toContain(join('composition', 'settings', 'DisplayTab.tsx'));
    const offenders = ui.filter((file) => /Eco-?Stage-?Gate/i.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
