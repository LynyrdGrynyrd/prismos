import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { activeHref, ALL_SCREENS, NAV_GROUPS, SETTINGS_NAV } from '../nav';

describe('the main navigation', () => {
  it('puts the screens for running gates first, reference last, and pins Settings separately', () => {
    expect(NAV_GROUPS.map((group) => [group.label, group.items.map((item) => item.title)])).toEqual([
      ['Gates', ['Dashboard', 'Pipeline', 'Portfolio Review']],
      ['Planning', ['Portfolio', 'Capacity', 'Scenarios', 'Strategy', 'Ideas']],
      ['Reference', ['Methodology']],
    ]);
    expect(SETTINGS_NAV.href).toBe('/settings');
    expect(SETTINGS_NAV.title).toBe('Settings');
  });

  it.each(ALL_SCREENS)('names $href the same in nav metadata and the browser tab', ({ title, href }) => {
    const page = readFileSync(join(__dirname, '..', '..', '..', 'app', '(app)', href, 'page.tsx'), 'utf8');
    expect(page).toContain(`title: '${title} | Pippin'`);
  });

  it('marks one screen, the closest to the address', () => {
    expect(activeHref('/portfolio/review')).toBe('/portfolio/review');
    expect(activeHref('/portfolio')).toBe('/portfolio');
    expect(activeHref('/pipeline/proj-1/prism')).toBe('/pipeline');
    expect(activeHref('/settings')).toBe('/settings');
    expect(activeHref('/pipelines')).toBeUndefined();
  });
});
