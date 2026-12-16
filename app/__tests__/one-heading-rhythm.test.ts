import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** U-22: SectionHeader is the one section title (h2) and PageHeader the one page title (h1). */
function tsx(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__') return [];
    if (statSync(path).isDirectory()) return tsx(path);
    return name.endsWith('.tsx') ? [path] : [];
  });
}

// An idea's title heads its own card in the ideas list; it is not a section title.
const ITEM_HEADINGS = [join('modules', 'ideas', 'ui', 'PrismIdeaCard.tsx')];

describe('one heading rhythm (U-22)', () => {
  it('styles no h2 by hand in module UI or app pages', () => {
    const files = [...tsx('modules').filter((file) => /\/ui\//.test(file)), ...tsx(join('app', '(app)'))];
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter((file) => !ITEM_HEADINGS.includes(file) && /<h2\b[^>]*className=/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('sets no text below 12px and no letter-spacing off the scale (docs/reference/design-system.md)', () => {
    const files = [...tsx('modules'), ...tsx('app'), ...tsx('platform'), ...tsx('shared'), ...tsx('composition')];
    const offenders = files.filter((file) => /\btext-\[\d+px\]|\btracking-\[/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('gives every app page, auth page and print document its h1 through PageHeader', () => {
    const files = [
      ...tsx('modules').filter((file) => /\/ui\//.test(file)),
      ...tsx(join('app', '(app)')),
      ...tsx(join('app', '(public)')),
      ...tsx('platform').filter((file) => /\/ui\//.test(file)),
    ];
    // The landing page's hero is marketing, not an app page.
    const offenders = files.filter((file) => file !== join('modules', 'onboarding', 'ui', 'LandingPage.tsx') && /<h1\b/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
