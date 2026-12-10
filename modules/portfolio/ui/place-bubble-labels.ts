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
  /** A status the bubble's color shows, such as "On Hold"; the label must carry it. */
  status?: string;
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
 * Greedy labels for the Portfolio Map. Status bubbles first (their color needs its
 * label), then biggest first, each label tries the right of its bubble, then the
 * left, above and below, and takes the first spot that stays inside the plot and
 * clears every placed label, every bubble and every obstacle (the quadrant names).
 * A status label that fits nowhere tries the status alone. A bubble with no free
 * spot gets no label; its tooltip and the table still name it.
 */
export function placeBubbleLabels(
  bubbles: readonly BubbleLabelRequest[],
  plot: Box,
  obstacles: readonly Box[],
): PlacedBubbleLabel[] {
  const taken: Box[] = [...obstacles];
  const placed: PlacedBubbleLabel[] = [];
  const order = [...bubbles].sort(
    (a, b) => Number(b.status !== undefined) - Number(a.status !== undefined) || b.r - a.r,
  );
  for (const bubble of order) {
    const { status } = bubble;
    const texts = status === undefined ? [bubble.text] : [`${bubble.text} · ${status}`, status];
    const fit = texts.map((text) => ({ text, spot: findSpot(bubble, text) })).find(({ spot }) => spot);
    if (!fit?.spot) continue;
    taken.push(fit.spot.box);
    placed.push({ id: bubble.id, text: fit.text, x: fit.spot.x, y: fit.spot.y, anchor: fit.spot.anchor });
  }
  return placed;

  function findSpot({ cx, cy, r }: BubbleLabelRequest, text: string) {
    const w = text.length * LABEL_CHAR_PX;
    const half = LABEL_HEIGHT / 2;
    const reach = r + GAP;
    const spots = [
      { x: cx + reach, y: cy, anchor: 'start', box: { left: cx + reach, right: cx + reach + w, top: cy - half, bottom: cy + half } },
      { x: cx - reach, y: cy, anchor: 'end', box: { left: cx - reach - w, right: cx - reach, top: cy - half, bottom: cy + half } },
      { x: cx, y: cy - reach - half, anchor: 'middle', box: { left: cx - w / 2, right: cx + w / 2, top: cy - reach - LABEL_HEIGHT, bottom: cy - reach } },
      { x: cx, y: cy + reach + half, anchor: 'middle', box: { left: cx - w / 2, right: cx + w / 2, top: cy + reach, bottom: cy + reach + LABEL_HEIGHT } },
    ] as const;
    return spots.find(
      ({ box }) =>
        box.left >= plot.left &&
        box.right <= plot.right &&
        box.top >= plot.top &&
        box.bottom <= plot.bottom &&
        !taken.some((t) => overlaps(box, t)) &&
        !bubbles.some((b) => hitsCircle(box, b)),
    );
  }
}
