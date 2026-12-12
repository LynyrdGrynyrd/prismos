import { block, contrast, token } from './theme-tokens';

/**
 * U-29: navy identity in both themes. Dark `--primary` is the light navy the dark charts already
 * emphasize in, not amber (amber stays the accent and the focus ring). Read from app/globals.css.
 */
describe('dark primary token (U-29)', () => {
  const dark = block('.dark');
  const primary = token(dark, 'primary');

  it('is navy, not amber', () => {
    const hue = Number(/--primary: ([\d.]+) /.exec(dark)?.[1]);
    expect(hue).toBeGreaterThanOrEqual(200);
    expect(hue).toBeLessThanOrEqual(230);
  });

  it('carries its foreground at 4.5:1 and stands 3:1 off the page and the card', () => {
    expect(contrast(token(dark, 'primary-foreground'), primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(primary, token(dark, 'background'))).toBeGreaterThanOrEqual(3);
    expect(contrast(primary, token(dark, 'card'))).toBeGreaterThanOrEqual(3);
  });

  it('keeps amber as the accent and the focus ring', () => {
    for (const name of ['accent', 'ring', 'sidebar-ring']) {
      expect(new RegExp(`--${name}: 38 92% 50%;`).test(dark), name).toBe(true);
    }
  });
});
