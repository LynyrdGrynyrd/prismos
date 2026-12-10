import { block, contrast, token } from './theme-tokens';

/** The focus ring on a sidebar link must show against the sidebar: 3:1 for a non-text indicator (WCAG 1.4.11). */
describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('sidebar focus ring, %s theme', (_name, selector) => {
  it('is at least 3:1 on the sidebar', () => {
    const theme = block(selector);
    expect(contrast(token(theme, 'sidebar-ring'), token(theme, 'sidebar-background'))).toBeGreaterThanOrEqual(3);
  });
});
