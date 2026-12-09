import type { InnovationType } from '@/modules/projects/model/prism-project';

/**
 * Innovation type colors, the one map every chart uses.
 *
 * Innovation type is ordinal: newness grows from incremental to radical, so the
 * four types take one navy ramp (light to dark; in dark mode, dim to bright)
 * instead of four unrelated hues. The values are CSS variables in
 * app/globals.css, so the theme switch needs no JavaScript. Both ramps pass the
 * dataviz ordinal checks (monotone lightness, step gaps >= 0.06, light end
 * >= 2:1 against the card surface).
 *
 * `ink` is the text color for a label set inside that fill: white or near-black,
 * whichever clears WCAG AA (4.5:1) on the fill in the current theme.
 */
export const INNOVATION_TYPE_COLOR: Record<InnovationType, { fill: string; ink: string }> = {
  incremental: { fill: 'var(--viz-incremental)', ink: 'var(--viz-incremental-ink)' },
  adjacent: { fill: 'var(--viz-adjacent)', ink: 'var(--viz-adjacent-ink)' },
  transformational: { fill: 'var(--viz-transformational)', ink: 'var(--viz-transformational-ink)' },
  radical: { fill: 'var(--viz-radical)', ink: 'var(--viz-radical-ink)' },
};
