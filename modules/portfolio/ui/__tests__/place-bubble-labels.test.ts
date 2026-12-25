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

const bubble = (id: string, cx: number, cy: number, r: number, text: string, flagged = false) => ({ id, cx, cy, r, text, flagged });

describe('placeBubbleLabels', () => {
  it('puts a lone label right of its bubble', () => {
    expect(placeBubbleLabels([bubble('a', 100, 100, 10, 'Alpha')], plot, [])).toEqual({
      placed: [{ id: 'a', text: 'Alpha', x: 114, y: 100, anchor: 'start' }],
      key: [],
    });
  });

  it('places a flagged label before a bigger plain one, and the bigger of two plain ones first', () => {
    const order = placeBubbleLabels(
      [bubble('small', 100, 40, 3, 'Small'), bubble('big', 100, 120, 12, 'Big'), bubble('flagged', 100, 200, 3, 'Beta · Red Flag', true)],
      plot,
      [],
    ).placed.map(({ id }) => id);
    expect(order).toEqual(['flagged', 'big', 'small']);
  });

  it('never loses a name: one with no room goes to the key under the number beside its bubble', () => {
    const tiny: Box = { left: 0, top: 0, right: 60, bottom: 40 };
    const { placed, key } = placeBubbleLabels(
      [bubble('right', 40, 20, 5, 'Strain-Indicating Pigment System'), bubble('left', 10, 20, 5, 'Halogen-Free Flame-Retardant PA6 · Red Flag', true)],
      tiny,
      [],
    );
    // Numbered from left to right, whichever was tried first.
    expect(key).toEqual([
      { id: 'left', text: 'Halogen-Free Flame-Retardant PA6 · Red Flag' },
      { id: 'right', text: 'Strain-Indicating Pigment System' },
    ]);
    expect(placed.map(({ id, text }) => [id, text])).toEqual([['left', '1'], ['right', '2']]);
  });

  it('names or numbers every bubble of a crowd, with no two labels over each other', () => {
    const crowd = Array.from({ length: 28 }, (_, i) => bubble(`p${i}`, 200 + (i % 7) * 18, 100 + Math.floor(i / 7) * 22, 4 + (i % 3), `Project Number ${i}`, i % 9 === 0));
    const { placed, key } = placeBubbleLabels(crowd, plot, []);
    expect(new Set(placed.map(({ id }) => id)).size).toBe(28);
    for (const { id, text } of placed) {
      const name = `Project Number ${id.slice(1)}`;
      expect(text === name || key[Number(text) - 1]?.text === name, `${id}: ${text}`).toBe(true);
    }
    const boxes = placed.filter((label) => !crowd.some((b) => b.cx === label.x && b.cy === label.y)).map(boxOf);
    boxes.forEach((box, i) => boxes.slice(i + 1).forEach((other) => expect(overlap(box, other)).toBe(false)));
  });

  it('moves left at the plot edge, and keeps clear of every bubble', () => {
    const { placed } = placeBubbleLabels([bubble('a', 480, 100, 10, 'Alpha')], plot, []);
    expect(placed[0]).toMatchObject({ anchor: 'end', x: 466 });

    const pair = [bubble('a', 200, 150, 4, 'Long-Glass PP for Metal Replacement'), bubble('b', 200, 160, 3, 'Strain-Indicating Pigment System')];
    for (const box of placeBubbleLabels(pair, plot, []).placed.map(boxOf)) {
      for (const b of pair) {
        const dx = Math.max(box.left - b.cx, 0, b.cx - box.right);
        const dy = Math.max(box.top - b.cy, 0, b.cy - box.bottom);
        expect(dx * dx + dy * dy).toBeGreaterThanOrEqual(b.r * b.r);
      }
    }
  });

  it('keeps clear of an obstacle such as a quadrant name', () => {
    const quadrantName: Box = { left: 110, top: 90, right: 200, bottom: 110 };
    expect(placeBubbleLabels([bubble('a', 100, 100, 6, 'Alpha')], plot, [quadrantName]).placed[0]?.anchor).toBe('end');
  });
});
