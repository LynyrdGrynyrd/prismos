import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { calculateGateHealth } from '@/modules/portfolio/model/portfolio-analytics';

describe('gate health', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ gateReviews: [], isGateReviewsHydrated: true });
  });

  afterEach(() => resetDALForTests());

  it('counts a gate review recorded in the app', () => {
    useStore.getState().addGateReview({
      projectId: 'p-test',
      gateNumber: 3,
      reviewDate: '2026-12-10',
      attendees: [],
      deliverables: [],
      mustMeet: [
        { criterion: 'Spec met', met: true },
        { criterion: 'Customer trial passed', met: false },
      ],
      shouldMeet: [],
      decision: 'kill',
      rationale: 'Customer trial failed.',
    });

    expect(calculateGateHealth(useStore.getState().gateReviews)).toEqual({
      totalGates: 1,
      killRate: 1,
      avgMustMeetPassRate: 0.5,
      gatesWithTeeth: true,
    });
  });
});
