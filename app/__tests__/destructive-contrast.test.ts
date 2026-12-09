import fs from 'node:fs';
import path from 'node:path';

/**
 * WCAG 2.x contrast of the destructive token, read from app/globals.css.
 * Text: `text-destructive` on the card, the page and the `/5` and `/10` tints.
 * Fill: `text-destructive-foreground` on `bg-destructive` and on its `/90` hover.
 * Tints and hovers are composited over the card, as they render in panels and dialogs.
 */
const css = fs.readFileSync(path.resolve(__dirname, '../globals.css'), 'utf8');

type Rgb = [number, number, number];

function block(selector: string): string {
  const start = css.indexOf(`${selector} {\n    /* Warm Executive`);
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start));
}

function token(theme: string, name: string): Rgb {
  const match = new RegExp(`--${name}: ([\\d.]+) ([\\d.]+)% ([\\d.]+)%;`).exec(theme);
  expect(match, `--${name}`).not.toBeNull();
  const [h, s, l] = [Number(match?.[1]), Number(match?.[2]) / 100, Number(match?.[3]) / 100];
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [channel(0), channel(8), channel(4)];
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function over(fg: Rgb, bg: Rgb, alpha: number): Rgb {
  return fg.map((c, i) => alpha * c + (1 - alpha) * (bg[i] ?? 0)) as Rgb;
}

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('destructive token, %s theme', (_name, selector) => {
  const theme = block(selector);
  const destructive = token(theme, 'destructive');
  const foreground = token(theme, 'destructive-foreground');
  const card = token(theme, 'card');
  const background = token(theme, 'background');

  it.each([
    ['card', card],
    ['background', background],
    ['5% tint', over(destructive, card, 0.05)],
    ['10% tint', over(destructive, card, 0.1)],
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
