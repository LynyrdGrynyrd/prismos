import { describe, expect, it } from 'vitest';
import { GateReviewRecordSchema } from '../gate-review';
import { PostLaunchReviewSchema } from '../post-launch-review';
import { ECO_CHECK_ITEMS, ecoCheckItems } from '../eco-design';

describe('ecoCheckItems (G-13)', () => {
  it('asks each gate about the stage just finished', () => {
    expect(ecoCheckItems(1).map((i) => i.id)).toEqual(['ecological-benefits', 'green-demand', 'sustainability-trends']);
    expect(ecoCheckItems(2).map((i) => i.id)).toContain('preliminary-lca');
    expect(ecoCheckItems(3).map((i) => i.id)).toContain('impact-baseline');
    expect(ecoCheckItems(4).map((i) => i.label)).toEqual([
      'Environmental criteria in the product specifications',
      'Eco-design tools and methods used',
      'Suppliers, sustainability experts or academics consulted',
      'Lower-impact materials chosen',
      'Manufacturing optimized for energy and resource efficiency',
      'Designed for disassembly, reuse and recycling',
      'Life cycle assessment done',
    ]);
    expect(ecoCheckItems(5).map((i) => i.id)).toContain('certification');
    expect(ecoCheckItems('post-launch').map((i) => i.id)).toContain('actual-impact');
  });

  it('asks 3 to 7 questions everywhere, each id unique across the sets', () => {
    const sets = ([1, 2, 3, 4, 5, 'post-launch'] as const).map((at) => ecoCheckItems(at));
    for (const set of sets) expect(set.length).toBeGreaterThanOrEqual(3);
    for (const set of sets) expect(set.length).toBeLessThanOrEqual(7);
    const ids = sets.flat().map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(ECO_CHECK_ITEMS.length);
  });
});

describe('records with an eco-design check (G-13)', () => {
  const review = {
    id: 'r1', projectId: 'p1', gateNumber: 4, reviewDate: '2026-11-20', attendees: [], deliverables: [],
    decision: 'go', rationale: 'Go.', mustMeet: [], shouldMeet: [],
    createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z',
  };
  const postLaunch = {
    id: 'pl1', projectId: 'p1', reviewType: 'final', metFinancialObjectives: true, reviewedBy: 'Ana', reviewedAt: '2026-11-20T10:00:00.000Z',
    createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z',
  };

  it('keeps each answer with its optional note, on a gate review and a post-launch review', () => {
    const ecoCheck = [
      { item: 'full-lca', answer: 'yes' },
      { item: 'lower-impact-materials', answer: 'no', note: 'Recycled grade fails the flame test' },
    ];
    expect(GateReviewRecordSchema.parse({ ...review, ecoCheck }).ecoCheck).toEqual(ecoCheck);
    const afterLaunch = [{ item: 'actual-impact', answer: 'not-applicable' }];
    expect(PostLaunchReviewSchema.parse({ ...postLaunch, ecoCheck: afterLaunch }).ecoCheck).toEqual(afterLaunch);
  });

  it('still reads records saved without one', () => {
    expect(GateReviewRecordSchema.parse(review)).not.toHaveProperty('ecoCheck');
    expect(PostLaunchReviewSchema.parse(postLaunch)).not.toHaveProperty('ecoCheck');
  });

  it('drops an answer it cannot read, and a second answer to one question', () => {
    const parsed = GateReviewRecordSchema.parse({
      ...review,
      ecoCheck: [
        { item: 'weather', answer: 'yes' },
        { item: 'full-lca', answer: 'maybe' },
        { item: 'eco-design-tools', answer: 'no' },
        { item: 'eco-design-tools', answer: 'yes' },
      ],
    });
    expect(parsed.ecoCheck).toEqual([{ item: 'eco-design-tools', answer: 'no' }]);
  });
});
