import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';

function makeLocalStorageMock() {
  const store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      Object.keys(store).forEach((k) => delete store[k]);
    }),
  };
}

const STORAGE_KEY = 'prismos-gate-reviews';

function makeReviewInput(overrides: Partial<Omit<GateReviewRecord, 'id' | 'createdAt' | 'updatedAt'>> = {}) {
  return {
    projectId: 'p-test',
    gateNumber: 3,
    reviewDate: '2026-04-25',
    attendees: [],
    deliverables: [],
    mustMeet: [],
    shouldMeet: [],
    decision: 'go' as const,
    rationale: 'Solid business case, on plan, resourced.',
    ...overrides,
  };
}

describe('gate-review-slice', () => {
  let lsMock: ReturnType<typeof makeLocalStorageMock>;

  beforeEach(() => {
    lsMock = makeLocalStorageMock();
    Object.defineProperty(window, 'localStorage', { value: lsMock, writable: true });
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({
      gateReviews: [],
      isGateReviewsHydrated: false,
    });
  });

  afterEach(() => {
    resetDALForTests();
    vi.restoreAllMocks();
  });

  describe('addGateReview', () => {
    it('appends a new review with generated id + timestamps', () => {
      useStore.getState().addGateReview(makeReviewInput());

      const reviews = useStore.getState().gateReviews;
      expect(reviews).toHaveLength(1);
      expect(reviews[0]!.id).toMatch(/^gr-/);
      expect(reviews[0]!.createdAt).toBeTruthy();
      expect(reviews[0]!.updatedAt).toBeTruthy();
      expect(reviews[0]!.decision).toBe('go');
    });

    it('saves the review once, through the DAL', () => {
      useStore.getState().addGateReview(makeReviewInput());
      const saved = JSON.parse(lsMock.getItem(STORAGE_KEY) ?? '[]') as GateReviewRecord[];
      expect(saved).toHaveLength(1);
      expect(saved[0]!.id).toBe(useStore.getState().gateReviews[0]!.id);
    });

    it('preserves attendees, deliverables, and minutesSummary', () => {
      useStore.getState().addGateReview(
        makeReviewInput({
          attendees: [{ id: 'a1', name: 'Alex', role: 'Sponsor', signedOff: true }],
          deliverables: [{ id: 'd1', label: 'VoC', required: true, complete: true }],
          minutesSummary: 'Discussed risk mitigations.',
        }),
      );
      const r = useStore.getState().gateReviews[0]!;
      expect(r.attendees).toHaveLength(1);
      expect(r.deliverables).toHaveLength(1);
      expect(r.minutesSummary).toBe('Discussed risk mitigations.');
    });
  });

  describe('updateGateReview', () => {
    it('patches a review and bumps updatedAt', () => {
      useStore.getState().addGateReview(makeReviewInput());
      const id = useStore.getState().gateReviews[0]!.id;
      const originalUpdatedAt = useStore.getState().gateReviews[0]!.updatedAt;

      // Wait a tick so timestamp differs
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.now() + 1000));

      useStore.getState().updateGateReview(id, { decision: 'kill', rationale: 'Risk profile shifted significantly.' });

      const updated = useStore.getState().gateReviews[0]!;
      expect(updated.decision).toBe('kill');
      expect(updated.rationale).toBe('Risk profile shifted significantly.');
      expect(updated.updatedAt).not.toBe(originalUpdatedAt);

      vi.useRealTimers();
    });

    it('is a no-op when id does not exist', () => {
      useStore.getState().addGateReview(makeReviewInput());
      const before = useStore.getState().gateReviews.length;

      useStore.getState().updateGateReview('does-not-exist', { decision: 'kill' });

      expect(useStore.getState().gateReviews).toHaveLength(before);
    });
  });

  describe('deleteGateReview', () => {
    it('removes the matching review and persists', () => {
      useStore.getState().addGateReview(makeReviewInput({ projectId: 'a' }));
      useStore.getState().addGateReview(makeReviewInput({ projectId: 'b' }));

      const target = useStore.getState().gateReviews.find((r) => r.projectId === 'a')!;
      useStore.getState().deleteGateReview(target.id);

      const remaining = useStore.getState().gateReviews;
      expect(remaining).toHaveLength(1);
      expect(remaining[0]!.projectId).toBe('b');
    });

    it('is a no-op when id does not exist (does not throw)', () => {
      expect(() => useStore.getState().deleteGateReview('nope')).not.toThrow();
    });
  });

  describe('loadGateReviews', () => {
    it('sets isGateReviewsHydrated=true after load', async () => {
      expect(useStore.getState().isGateReviewsHydrated).toBe(false);
      await useStore.getState().loadGateReviews();
      expect(useStore.getState().isGateReviewsHydrated).toBe(true);
    });

    it('hydrates through the DAL', async () => {
      const seed: GateReviewRecord[] = [
        {
          id: 'gr-seed-1',
          projectId: 'p-seed',
          gateNumber: 2,
          reviewDate: '2026-03-01',
          attendees: [],
          deliverables: [],
          mustMeet: [],
          shouldMeet: [],
          decision: 'hold',
          rationale: 'Need additional VoC data before commitment.',
          createdAt: '2026-03-01T00:00:00.000Z',
          updatedAt: '2026-03-01T00:00:00.000Z',
        },
      ];
      lsMock.setItem(STORAGE_KEY, JSON.stringify(seed));

      await useStore.getState().loadGateReviews();
      expect(useStore.getState().gateReviews).toHaveLength(1);
      expect(useStore.getState().gateReviews[0]!.id).toBe('gr-seed-1');
    });

    it('skips invalid records during hydration (silent recovery)', async () => {
      lsMock.setItem(
        STORAGE_KEY,
        JSON.stringify([
          { id: 'gr-good', projectId: 'p', gateNumber: 1, reviewDate: '2026-01-01', attendees: [], deliverables: [], decision: 'go', rationale: 'ok', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
          { id: 'invalid' /* missing required fields */ },
        ]),
      );

      await useStore.getState().loadGateReviews();
      const reviews = useStore.getState().gateReviews;
      expect(reviews).toHaveLength(1);
      expect(reviews[0]!.id).toBe('gr-good');
    });

    it('returns empty array when localStorage has malformed JSON', async () => {
      lsMock.setItem(STORAGE_KEY, '{not-json');

      await useStore.getState().loadGateReviews();
      expect(useStore.getState().gateReviews).toEqual([]);
    });
  });
});
