import { describe, expect, it } from 'vitest';

import { LABEL_CHAR_PX, placeBubbleLabels, type Box, type PlacedBubbleLabel } from '../place-bubble-labels';

const plot: Box = { left: 0, top: 0, right: 500, bottom: 300 };

/** The box a placed label covers, as the placement sizes it. */
function boxOf({ text, x, y, anchor }: PlacedBubbleLabel): Box {
  const w = text.length * LABEL_CHAR_PX;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return { left, right: left + w, top: y - 7, bottom: y + 7 };
}

function overlap(a: Box, b: Box) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

describe('placeBubbleLabels', () => {
  // A status bubble is labeled before bigger plain ones, and falls back to its status alone.
  it('keeps a status label on a crowded strip, before a bigger plain bubble', () => {
    const strip: Box = { left: 0, top: 0, right: 200, bottom: 30 };
    const labels = placeBubbleLabels(
      [
        { id: 'plain', cx: 100, cy: 15, r: 10, text: 'PPPPPPPPPP' },
        { id: 'flagged', cx: 190, cy: 15, r: 3, text: 'Beta', status: 'Red Flag' },
      ],
      strip,
      [],
    );
    expect(labels.find((l) => l.id === 'flagged')?.text).toBe('Red Flag');
    expect(labels.find((l) => l.id === 'plain')?.anchor).toBe('end');
  });

  it('names the bubble beside its status when there is room', () => {
    const [label] = placeBubbleLabels([{ id: 'b', cx: 100, cy: 100, r: 5, text: 'Beta', status: 'On Hold' }], plot, []);
    expect(label?.text).toBe('Beta · On Hold');
  });

  it('puts a lone label right of its bubble', () => {
    const [label] = placeBubbleLabels([{ id: 'a', cx: 100, cy: 100, r: 10, text: 'Alpha' }], plot, []);
    expect(label).toEqual({ id: 'a', text: 'Alpha', x: 114, y: 100, anchor: 'start' });
  });

  it.each([
    ['side by side', { cx: 210, cy: 150 }],
    ['stacked', { cx: 200, cy: 160 }],
  ])('gives two bubbles 10 px apart (%s) labels that do not overlap, or drops one', (_, position) => {
    const bubbles = [
      { id: 'a', cx: 200, cy: 150, r: 4, text: 'Long-Glass PP for Metal Replacement' },
      { id: 'b', ...position, r: 3, text: 'Strain-Indicating Pigment System' },
    ];
    const placed = placeBubbleLabels(bubbles, plot, []);
    expect(placed.length).toBeGreaterThan(0);
    const [first, second] = placed.map(boxOf);
    if (first && second) expect(overlap(first, second)).toBe(false);
    for (const box of placed.map(boxOf)) {
      for (const b of bubbles) {
        const dx = Math.max(box.left - b.cx, 0, b.cx - box.right);
        const dy = Math.max(box.top - b.cy, 0, b.cy - box.bottom);
        expect(dx * dx + dy * dy).toBeGreaterThanOrEqual(b.r * b.r);
      }
    }
  });

  it('labels the bigger bubble first', () => {
    // Both want the same spot right of them; only one fits, and it goes to the bigger bubble.
    const placed = placeBubbleLabels(
      [
        { id: 'small', cx: 440, cy: 150, r: 4, text: 'Small' },
        { id: 'big', cx: 440, cy: 162, r: 12, text: 'Big' },
      ],
      { ...plot, right: 480 },
      [],
    );
    expect(placed[0]?.id).toBe('big');
  });

  it('moves left at the plot edge, then drops a label that fits nowhere', () => {
    const [left] = placeBubbleLabels([{ id: 'a', cx: 480, cy: 100, r: 10, text: 'Alpha' }], plot, []);
    expect(left).toMatchObject({ anchor: 'end', x: 466 });

    const tiny: Box = { left: 0, top: 0, right: 40, bottom: 40 };
    expect(placeBubbleLabels([{ id: 'a', cx: 20, cy: 20, r: 10, text: 'Halogen-Free Flame-Retardant PA6' }], tiny, [])).toEqual([]);
  });

  it('keeps clear of an obstacle such as a quadrant name', () => {
    const quadrantName: Box = { left: 110, top: 90, right: 200, bottom: 110 };
    const [label] = placeBubbleLabels([{ id: 'a', cx: 100, cy: 100, r: 6, text: 'Alpha' }], plot, [quadrantName]);
    expect(label?.anchor).toBe('end');
  });
});
