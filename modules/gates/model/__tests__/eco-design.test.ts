import { describe, expect, it } from 'vitest';
import { GateReviewRecordSchema } from '../gate-review';
import { PostLaunchReviewSchema } from '../post-launch-review';
import { ECO_CHECK_ITEMS, POST_LAUNCH_ECO_CHECK_ITEMS, ecoCheckItems } from '../eco-design';

describe('ecoCheckItems (G-13)', () => {
  const ids = (variant: Parameters<typeof ecoCheckItems>[0], gate: number) => ecoCheckItems(variant, gate).map((i) => i.id);

  it('asks each gate of the full process about the stage it closes', () => {
    expect(ids('full', 1)).toEqual(['ecological-benefits', 'green-demand', 'sustainability-trends']);
    expect(ids('full', 2)).toContain('preliminary-lca');
    expect(ids('full', 3)).toContain('impact-baseline');
    expect(ecoCheckItems('full', 4).map((i) => i.label)).toEqual([
      'Environmental criteria in the product specifications',
      'Eco-design tools and methods used',
      'Suppliers, sustainability experts or academics consulted',
      'Lower-impact materials chosen',
      'Manufacturing optimized for energy and resource efficiency',
      'Designed for disassembly, reuse and recycling',
      'Life cycle assessment done',
    ]);
    expect(ids('full', 5)).toContain('certification');
    expect(POST_LAUNCH_ECO_CHECK_ITEMS.map((i) => i.id)).toContain('actual-impact');
  });

  it('asks a Lite gate about every stage it closes, so no stage is skipped', () => {
    expect(ids('lite', 3)).toEqual([...ids('full', 2), ...ids('full', 3)]);
    expect(ids('lite', 5)).toEqual([...ids('full', 4), ...ids('full', 5)]);
  });

  it('asks XPress Gate 3 about scoping and the business case, and TD gates as the full process', () => {
    expect(ids('xpress', 3)).toEqual([...ids('full', 2), ...ids('full', 3)]);
    for (const gate of [1, 2, 3, 4]) expect(ids('td', gate)).toEqual(ids('full', gate));
  });

  it('asks nothing of an AI-adoption project at any RAPID gate (S-12)', () => {
    for (const gate of [1, 2, 3, 4]) expect(ids('rapid', gate)).toEqual([]);
  });

  it('asks nothing at a gate the process does not hold', () => {
    expect(ids('lite', 2)).toEqual([]);
    expect(ids('xpress', 5)).toEqual([]);
  });

  it('asks 3 to 7 questions per stage, each id unique', () => {
    const sets = [1, 2, 3, 4, 5].map((gate) => ecoCheckItems('full', gate)).concat([POST_LAUNCH_ECO_CHECK_ITEMS]);
    for (const set of sets) expect(set.length).toBeGreaterThanOrEqual(3);
    for (const set of sets) expect(set.length).toBeLessThanOrEqual(7);
    const all = sets.flat().map((i) => i.id);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(ECO_CHECK_ITEMS.length);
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
