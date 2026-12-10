import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { calculateGateHealth } from '@/modules/portfolio/model/portfolio-analytics';
import { resetPrismProjectWriteQueueForTests } from '@/modules/projects/state';

describe('gate health', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismProjects: [makeProject({ id: 'p-test' })], gateReviews: [], isGateReviewsHydrated: true });
  });

  afterEach(() => {
    resetPrismProjectWriteQueueForTests();
    resetDALForTests();
  });

  it('counts a gate review recorded in the app', () => {
    useStore.getState().recordGateDecision({
      projectId: 'p-test',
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
