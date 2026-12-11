import { describe, expect, it } from 'vitest';
import { GateReviewRecordSchema } from '../gate-review';
import { SUPPLY_CHECK_ITEMS, supplyCheckItems } from '../supply-check';

describe('supplyCheckItems (G-12)', () => {
  it('asks the seven supply and vulnerability questions at Gates 2, 3 and 4', () => {
    for (const gate of [2, 3, 4]) {
      expect(supplyCheckItems(gate).map((item) => item.label)).toEqual([
        'Material availability',
        'Sourcing options or backup supplier',
        'Alternative materials',
        'Regional sourcing',
        'Manufacturability',
        'Backup technical path',
        'Vulnerability reviewed',
      ]);
    }
  });

  it('asks none at Gates 1 and 5', () => {
    expect(supplyCheckItems(1)).toEqual([]);
    expect(supplyCheckItems(5)).toEqual([]);
  });

  it('gives every item a unique id', () => {
    expect(new Set(SUPPLY_CHECK_ITEMS.map((item) => item.id)).size).toBe(SUPPLY_CHECK_ITEMS.length);
  });
});

describe('a review with a supply check (G-12)', () => {
  const review = {
    id: 'r1', projectId: 'p1', gateNumber: 3, reviewDate: '2026-11-20', attendees: [], deliverables: [],
    decision: 'go', rationale: 'Go.', mustMeet: [], shouldMeet: [],
    createdAt: '2026-11-20T10:00:00.000Z', updatedAt: '2026-11-20T10:00:00.000Z',
  };

  it('keeps each answer with its optional note', () => {
    const supplyCheck = [
      { item: 'material-availability', answer: 'yes' },
      { item: 'regional-sourcing', answer: 'no', note: 'Single supplier in Asia' },
      { item: 'backup-technical-path', answer: 'not-applicable' },
    ];
    expect(GateReviewRecordSchema.parse({ ...review, supplyCheck }).supplyCheck).toEqual(supplyCheck);
  });

  it('still reads a review recorded without one', () => {
    expect(GateReviewRecordSchema.parse(review)).not.toHaveProperty('supplyCheck');
  });

  it('rejects an unknown item or answer', () => {
    expect(GateReviewRecordSchema.safeParse({ ...review, supplyCheck: [{ item: 'weather', answer: 'yes' }] }).success).toBe(false);
    expect(GateReviewRecordSchema.safeParse({ ...review, supplyCheck: [{ item: 'manufacturability', answer: 'maybe' }] }).success).toBe(false);
  });
});
