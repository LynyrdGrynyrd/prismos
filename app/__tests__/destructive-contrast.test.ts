import { block, contrast, over, token } from './theme-tokens';

/**
 * WCAG 2.x contrast of the destructive token, read from app/globals.css.
 * Text: `text-destructive` on the card, the page, muted rows and the `/5` and `/10` tints (pills).
 * Fill: `text-destructive-foreground` on `bg-destructive` and on its `/90` hover.
 * Tints and hovers are composited over the card, as they render in panels and dialogs.
 */
describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('destructive token, %s theme', (_name, selector) => {
  const theme = block(selector);
  const destructive = token(theme, 'destructive');
  const foreground = token(theme, 'destructive-foreground');
  const card = token(theme, 'card');
  const background = token(theme, 'background');
  const muted = token(theme, 'muted');

  it.each([
    ['card', card],
    ['background', background],
    ['5% tint', over(destructive, card, 0.05)],
    ['10% tint', over(destructive, card, 0.1)],
    ['muted', muted],
    ['10% tint on muted', over(destructive, muted, 0.1)],
  ])('text on %s is at least 4.5:1', (_surface, surface) => {
    expect(contrast(destructive, surface)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['fill', destructive],
    ['90% hover', over(destructive, card, 0.9)],
  ])('foreground on the %s is at least 4.5:1', (_state, fill) => {
    expect(contrast(foreground, fill)).toBeGreaterThanOrEqual(4.5);
  });
});
