import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { rederivePrism } from '@/composition/store/rederive-prism';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_PS_MODEL, PRISM_CRITERIA } from '@/modules/prism/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

const STAMP = '2026-12-01T00:00:00.000Z';

// One sub-factor scored (PA1 = 9). Before the 7-of-7 rule this stored total 10.08 and Ps 11.05%.
const STALE_PARTIAL: PrismEvaluationModel = {
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Initial Evaluation',
  mode: 'individual',
  raters: [{ id: 'r1', name: 'Primary Rater', type: 'human' }],
  raterScores: [
    { raterId: 'r1', criterionScores: [{ criterionId: 'PA', subFactorScores: [{ subFactorId: 'PA1', score: 9 }] }] },
  ],
  calculations: { mainScores: { PA: 3.6 }, scoredCriteria: 0, totalScore: 10.08, ps: 11.05, psModel: 'lookup' },
  createdAt: STAMP,
  updatedAt: STAMP,
};

// Every sub-factor at 5: total 50.
const ALL_FIVES: PrismEvaluationModel = {
  ...STALE_PARTIAL,
  raterScores: [
    {
      raterId: 'r1',
      criterionScores: PRISM_CRITERIA.map((c) => ({
        criterionId: c.id,
        subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score: 5 })),
      })),
    },
  ],
};

const evaluationOf = () => useStore.getState().prismProjects[0]?.prismEvaluations[0];

describe('PRISM results are re-derived, not trusted from storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetDALForTests();
    useStore.setState({ prismProjects: [], portfolioSettings: { ...useStore.getState().portfolioSettings, psModel: DEFAULT_PS_MODEL } });
  });

  it('rederivePrism turns a stored partial total of 10.08 into null and saves nothing', () => {
    useStore.setState({ prismProjects: [makeProject({ prismEvaluations: [STALE_PARTIAL] })] });
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    rederivePrism();

    expect(evaluationOf()?.calculations).toMatchObject({ scoredCriteria: 0, totalScore: null, ps: null });
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('reloadSharedData re-derives what it loads', async () => {
    window.localStorage.setItem('prismos-prism-projects', JSON.stringify([makeProject({ prismEvaluations: [STALE_PARTIAL] })]));
    setDAL(localStorageDAL);

    await reloadSharedData();

    expect(evaluationOf()?.calculations).toMatchObject({ totalScore: null, ps: null });
  });

  it("uses the portfolio's own Ps model", () => {
    useStore.setState({ prismProjects: [makeProject({ prismEvaluations: [ALL_FIVES] })] });
    rederivePrism();
    const before = evaluationOf()?.calculations.ps;

    const { portfolioSettings } = useStore.getState();
    useStore.setState({ portfolioSettings: { ...portfolioSettings, psModel: { type: 'linear', linear: { slope: 1.2255, intercept: -22.56 } } } });
    rederivePrism();

    const after = evaluationOf()?.calculations;
    expect(after?.psModel).toBe('linear');
    expect(after?.ps).toBeCloseTo(1.2255 * 50 - 22.56, 2);
    expect(after?.ps).not.toBeCloseTo(before ?? 0, 2);
  });
});
