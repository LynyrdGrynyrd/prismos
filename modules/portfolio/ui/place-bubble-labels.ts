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
  /** The project's name, with what sets it apart when something does: "PCR Compound · On Hold". */
  text: string;
  /** Its label carries more than the name, such as the status its color shows: placed first. */
  flagged: boolean;
}

export interface PlacedBubbleLabel {
  id: string;
  text: string;
  /** Anchor point; the text is vertically centered on y. */
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
}

export interface BubbleLabels {
  /** What to write on the map: a bubble's name, or its number in `key` where the name has no room. */
  placed: PlacedBubbleLabel[];
  /** The names the map had no room for, numbered from 1 in this order. */
  key: { id: string; text: string }[];
}

/** Average glyph width of 11px Inter at weight 500, to size a label without measuring it. */
export const LABEL_CHAR_PX = 6.3;
const LABEL_HEIGHT = 14;
const GAP = 4;

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** Whether a bubble covers any of the box. */
export function hitsCircle(box: Box, { cx, cy, r }: Pick<BubbleLabelRequest, 'cx' | 'cy' | 'r'>): boolean {
  const dx = Math.max(box.left - cx, 0, cx - box.right);
  const dy = Math.max(box.top - cy, 0, cy - box.bottom);
  return dx * dx + dy * dy < r * r;
}

/** The label's spots around its bubble, `reach` from its center: right, left, above, below, then the corners. */
function spotsAround({ cx, cy }: BubbleLabelRequest, width: number, reach: number) {
  const half = LABEL_HEIGHT / 2;
  const corner = reach * Math.SQRT1_2;
  return [
    { x: cx + reach, y: cy, anchor: 'start' },
    { x: cx - reach, y: cy, anchor: 'end' },
    { x: cx, y: cy - reach - half, anchor: 'middle' },
    { x: cx, y: cy + reach + half, anchor: 'middle' },
    { x: cx + corner, y: cy - corner - half, anchor: 'start' },
    { x: cx + corner, y: cy + corner + half, anchor: 'start' },
    { x: cx - corner, y: cy - corner - half, anchor: 'end' },
    { x: cx - corner, y: cy + corner + half, anchor: 'end' },
  ].map((spot) => {
    const left = { start: spot.x, middle: spot.x - width / 2, end: spot.x - width }[spot.anchor] ?? spot.x;
    return {
      x: spot.x,
      y: spot.y,
      anchor: spot.anchor as PlacedBubbleLabel['anchor'],
      box: { left, right: left + width, top: spot.y - half, bottom: spot.y + half },
    };
  });
}

/**
 * Labels for the Portfolio Map, so that every bubble has its name. Flagged bubbles first, then biggest first, each takes the first spot beside it that stays inside the plot
 * and clears every placed label, every bubble and every obstacle (the quadrant names, the reward line's
 * label). A name with no free spot moves to the key and the bubble takes its number, beside it or, in
 * the thickest crowd, on it.
 */
export function placeBubbleLabels(
  bubbles: readonly BubbleLabelRequest[],
  plot: Box,
  obstacles: readonly Box[],
): BubbleLabels {
  const taken: Box[] = [...obstacles];
  const placed: PlacedBubbleLabel[] = [];
  const noRoom = new Set<string>();

  function place(bubble: BubbleLabelRequest, text: string): boolean {
    const spot = spotsAround(bubble, text.length * LABEL_CHAR_PX, bubble.r + GAP).find(
      ({ box }) =>
        box.left >= plot.left &&
        box.right <= plot.right &&
        box.top >= plot.top &&
        box.bottom <= plot.bottom &&
        !taken.some((t) => overlaps(box, t)) &&
        !bubbles.some((b) => hitsCircle(box, b)),
    );
    if (!spot) return false;
    taken.push(spot.box);
    placed.push({ id: bubble.id, text, x: spot.x, y: spot.y, anchor: spot.anchor });
    return true;
  }

  for (const bubble of bubbles.toSorted((a, b) => Number(b.flagged) - Number(a.flagged) || b.r - a.r)) {
    if (!place(bubble, bubble.text)) noRoom.add(bubble.id);
  }
  // Numbered from left to right, as the eye meets them.
  const numbered = bubbles.filter((b) => noRoom.has(b.id)).toSorted((a, b) => a.cx - b.cx || a.cy - b.cy);
  numbered.forEach((bubble, i) => {
    const text = String(i + 1);
    if (!place(bubble, text)) placed.push({ id: bubble.id, text, x: bubble.cx, y: bubble.cy, anchor: 'middle' });
  });
  return { placed, key: numbered.map(({ id, text }) => ({ id, text })) };
}
