import type { InnovationType } from '@/modules/projects/model/prism-project';

/**
 * Innovation type colors, the one map every chart uses.
 *
 * Innovation type is ordinal: newness grows from incremental to radical, so the
 * four types take one navy ramp (light to dark; in dark mode, dim to bright)
 * instead of four unrelated hues. The values are CSS variables in
 * app/globals.css, so the theme switch needs no JavaScript. Both ramps pass the
 * dataviz ordinal checks (monotone lightness, step gaps >= 0.06, light end
 * >= 3:1 against the card surface, the floor for marks).
 */
export const INNOVATION_TYPE_COLOR: Record<InnovationType, { fill: string }> = {
  incremental: { fill: 'var(--viz-incremental)' },
  adjacent: { fill: 'var(--viz-adjacent)' },
  transformational: { fill: 'var(--viz-transformational)' },
  radical: { fill: 'var(--viz-radical)' },
};
