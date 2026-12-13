/** Maps a domain linearly onto a range; a domain of zero width maps to the middle of the range. */
export function linearScale([d0, d1]: readonly [number, number], [r0, r1]: readonly [number, number]) {
  return (value: number) => (d1 === d0 ? (r0 + r1) / 2 : r0 + ((value - d0) / (d1 - d0)) * (r1 - r0));
}

/** From each reach up, the finest step a currency tick label still tells apart: a tenth of $B, $M or $K. */
const FINEST_STEP_FROM: readonly (readonly [reach: number, step: number])[] = [
  [1e9, 1e8],
  [1e6, 1e5],
  [1e3, 100],
];

/**
 * A 1, 2 or 5 step that cuts lo..hi into about five parts, so ticks land on round amounts. It is
 * never finer than a currency tick label prints (one decimal of $K, $M or $B), so no two ticks
 * read alike.
 */
export function roundStep(lo: number, hi: number): number {
  const reach = Math.max(Math.abs(lo), Math.abs(hi));
  const finest = FINEST_STEP_FROM.find(([from]) => reach >= from)?.[1] ?? 1;
  const rawStep = Math.max((hi - lo) / 5, finest);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  return ([1, 2, 5, 10].find((m) => m * magnitude >= rawStep) ?? 10) * magnitude;
}

/** The multiples of `step` from lo to hi, both included. */
export function ticksWithin(lo: number, hi: number, step: number): number[] {
  const first = Math.ceil(lo / step);
  return Array.from({ length: Math.max(0, Math.floor(hi / step) - first + 1) }, (_, i) => (first + i) * step);
}
