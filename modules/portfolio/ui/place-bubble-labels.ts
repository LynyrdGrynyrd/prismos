/** A rectangle in SVG pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BubbleLabelRequest {
  id: string;
  cx: number;
  cy: number;
  r: number;
  text: string;
}

export interface PlacedBubbleLabel {
  id: string;
  text: string;
  /** Anchor point; the text is vertically centered on y. */
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

/** Average glyph width of 11px Inter at weight 500, to size a label without measuring it. */
export const LABEL_CHAR_PX = 6.3;
const LABEL_HEIGHT = 14;
const GAP = 4;

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function hitsCircle(box: Box, { cx, cy, r }: BubbleLabelRequest): boolean {
  const dx = Math.max(box.left - cx, 0, cx - box.right);
  const dy = Math.max(box.top - cy, 0, cy - box.bottom);
  return dx * dx + dy * dy < r * r;
}

/**
 * Greedy labels for the Portfolio Map. Biggest bubble first, each label tries the
 * right of its bubble, then the left, above and below, and takes the first spot
 * that stays inside the plot and clears every placed label, every bubble and every
 * obstacle (the quadrant names). A bubble with no free spot gets no label; its
 * tooltip and the table still name it.
 */
export function placeBubbleLabels(
  bubbles: readonly BubbleLabelRequest[],
  plot: Box,
  obstacles: readonly Box[],
): PlacedBubbleLabel[] {
  const taken: Box[] = [...obstacles];
  const placed: PlacedBubbleLabel[] = [];
  for (const bubble of [...bubbles].sort((a, b) => b.r - a.r)) {
    const { cx, cy, text } = bubble;
    const w = text.length * LABEL_CHAR_PX;
    const half = LABEL_HEIGHT / 2;
    const reach = bubble.r + GAP;
    const spots = [
      { x: cx + reach, y: cy, anchor: 'start', box: { left: cx + reach, right: cx + reach + w, top: cy - half, bottom: cy + half } },
      { x: cx - reach, y: cy, anchor: 'end', box: { left: cx - reach - w, right: cx - reach, top: cy - half, bottom: cy + half } },
      { x: cx, y: cy - reach - half, anchor: 'middle', box: { left: cx - w / 2, right: cx + w / 2, top: cy - reach - LABEL_HEIGHT, bottom: cy - reach } },
      { x: cx, y: cy + reach + half, anchor: 'middle', box: { left: cx - w / 2, right: cx + w / 2, top: cy + reach, bottom: cy + reach + LABEL_HEIGHT } },
    ] as const;
    const spot = spots.find(
      ({ box }) =>
        box.left >= plot.left &&
        box.right <= plot.right &&
        box.top >= plot.top &&
        box.bottom <= plot.bottom &&
        !taken.some((t) => overlaps(box, t)) &&
        !bubbles.some((b) => hitsCircle(box, b)),
    );
    if (!spot) continue;
    taken.push(spot.box);
    placed.push({ id: bubble.id, text, x: spot.x, y: spot.y, anchor: spot.anchor });
  }
  return placed;
}
