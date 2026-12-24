import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { activeHref, NAV_GROUPS } from '../nav';

const screens = NAV_GROUPS.flatMap((group) => group.items);

describe('the main navigation', () => {
  it('puts the screens for running gates first and the reference material last', () => {
    expect(NAV_GROUPS.map((group) => [group.label, group.items.map((item) => item.title)])).toEqual([
      ['Gates', ['Dashboard', 'Pipeline', 'Portfolio Review']],
      ['Planning', ['Portfolio', 'Scenarios', 'Strategy', 'Ideas']],
      ['Reference', ['Case Study', 'Methodology', 'Calculators']],
      [undefined, ['Settings']],
    ]);
  });

  it.each(screens)('names $href the same in the sidebar and the browser tab', ({ title, href }) => {
    const group = href === '/case-study' ? '(public)' : '(app)';
    const page = readFileSync(join(__dirname, '..', '..', '..', 'app', group, href, 'page.tsx'), 'utf8');
    expect(page).toContain(`title: '${title} | PrismOS'`);
  });

  it('marks one screen, the closest to the address', () => {
    expect(activeHref('/portfolio/review')).toBe('/portfolio/review');
    expect(activeHref('/portfolio')).toBe('/portfolio');
    expect(activeHref('/pipeline/proj-1/prism')).toBe('/pipeline');
    expect(activeHref('/pipelines')).toBeUndefined();
  });
});
