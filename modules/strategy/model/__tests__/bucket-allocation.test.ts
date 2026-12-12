/**
 * @see Cooper, R.G., Edgett, S.J. & Kleinschmidt, E.J. (2001). Portfolio Management for New Products, Ch. 3.
 */
import { describe, expect, it } from 'vitest';
import { calculateBucketAllocation } from '../bucket-allocation';
import type { StrategicBucket } from '../strategic-buckets';
import { makeProject as baseProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '@/modules/projects/model';

function makeProject(
  id: string,
  {
    innovationType = 'incremental',
    resources = 100,
    unit = 'dollars',
    ecv = 1000,
    status = 'active',
  }: {
    innovationType?: PrismProject['innovationType'];
    resources?: number;
    unit?: PrismProject['financials']['resourcesRemainingUnit'];
    ecv?: number;
    status?: PrismProject['status'];
  } = {},
): PrismProject {
  const base = baseProject({ gate: 3 });
  return {
    ...base,
    id,
    innovationType,
    status,
    financials: { ...base.financials, ecv, resourcesRemaining: resources, resourcesRemainingUnit: unit },
  };
}

function makeBucket(id: string, name: string, targetPercent: number): StrategicBucket {
  return { id, name, targetAllocationPercent: targetPercent };
}

const BUCKETS = [
  makeBucket('b1', 'Incremental', 70),
  makeBucket('b2', 'Adjacent', 20),
  makeBucket('b3', 'Transformational', 10),
];

const share = (result: ReturnType<typeof calculateBucketAllocation>, id: string) =>
  result.buckets.find((b) => b.bucketId === id)?.actualPercent;

describe('calculateBucketAllocation', () => {
  it('splits resources remaining, so a negative ECV leaves every share within 0-100', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 300, ecv: 5_000 }),
        makeProject('a1', { innovationType: 'adjacent', resources: 100, ecv: -800_000 }),
      ],
      BUCKETS,
    );

    expect(share(result, 'b1')).toBeCloseTo(75, 5);
    expect(share(result, 'b2')).toBeCloseTo(25, 5);
    expect(share(result, 'b3')).toBe(0);
    expect(result.buckets.every((b) => b.actualPercent !== null && b.actualPercent >= 0 && b.actualPercent <= 100)).toBe(true);
  });

  it('leaves out on-hold projects and counts them', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 100 }),
        makeProject('a1', { innovationType: 'adjacent', resources: 900, status: 'on-hold' }),
      ],
      BUCKETS,
    );

    expect(share(result, 'b1')).toBeCloseTo(100, 5);
    expect(share(result, 'b2')).toBe(0);
    expect(result.excluded.onHold).toBe(1);
  });

  it('leaves out AI-adoption projects and counts them (S-12)', () => {
    const tool = { ...makeProject('ai1', { innovationType: 'adjacent', resources: 900 }), trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    const result = calculateBucketAllocation([makeProject('i1', { innovationType: 'incremental', resources: 100 }), tool], BUCKETS);

    expect(share(result, 'b1')).toBeCloseTo(100, 5);
    expect(share(result, 'b2')).toBe(0);
    expect(result.excluded.aiAdoption).toBe(1);
  });

  it('uses a dollar basis for a mix of units and counts the person-day projects', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 100, unit: 'dollars' }),
        makeProject('a1', { innovationType: 'adjacent', resources: 50, unit: 'person-days' }),
        makeProject('a2', { innovationType: 'adjacent', resources: 70, unit: 'person-days' }),
      ],
      BUCKETS,
    );

    expect(result.unit).toBe('dollars');
    expect(share(result, 'b1')).toBeCloseTo(100, 5);
    expect(result.excluded.otherUnit).toBe(2);
  });

  it('uses person-days when no counted project is in dollars', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 30, unit: 'person-days' }),
        makeProject('a1', { innovationType: 'adjacent', resources: 10, unit: 'person-days' }),
      ],
      BUCKETS,
    );

    expect(result.unit).toBe('person-days');
    expect(share(result, 'b1')).toBeCloseTo(75, 5);
    expect(result.excluded.otherUnit).toBe(0);
  });

  it('ignores a dollar project with nothing remaining when picking the unit', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 30, unit: 'person-days' }),
        makeProject('a1', { innovationType: 'adjacent', resources: 10, unit: 'person-days' }),
        makeProject('a2', { innovationType: 'adjacent', resources: 0, unit: 'dollars' }),
      ],
      BUCKETS,
    );

    expect(result.unit).toBe('person-days');
    expect(share(result, 'b1')).toBeCloseTo(75, 5);
    expect(result.excluded.otherUnit).toBe(1);
  });

  it('gives null shares when no counted project has resources remaining', () => {
    const empty = calculateBucketAllocation([], BUCKETS);
    expect(empty.buckets).toHaveLength(3);
    expect(empty.buckets.every((b) => b.actualPercent === null && b.projectCount === 0)).toBe(true);

    const spent = calculateBucketAllocation([makeProject('i1', { resources: 0 })], BUCKETS);
    expect(spent.buckets.every((b) => b.actualPercent === null)).toBe(true);
  });

  it('gives shares that sum to 100', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 333 }),
        makeProject('a1', { innovationType: 'adjacent', resources: 333 }),
        makeProject('t1', { innovationType: 'transformational', resources: 334 }),
      ],
      BUCKETS,
    );

    const total = result.buckets.reduce((sum, b) => sum + (b.actualPercent ?? 0), 0);
    expect(Math.abs(total - 100)).toBeLessThanOrEqual(0.01);
  });

  it('leaves out killed and completed projects, and counts a type with no bucket', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 100 }),
        makeProject('k1', { innovationType: 'adjacent', resources: 900, status: 'killed' }),
        makeProject('c1', { innovationType: 'adjacent', resources: 900, status: 'completed' }),
        makeProject('r1', { innovationType: 'radical', resources: 900 }),
      ],
      BUCKETS,
    );

    expect(share(result, 'b1')).toBeCloseTo(100, 5);
    expect(result.excluded).toEqual({ aiAdoption: 0, onHold: 0, otherUnit: 0, noBucket: 1 });
  });

  it('counts red-flag projects and reports each bucket’s resources and project count', () => {
    const result = calculateBucketAllocation(
      [
        makeProject('i1', { innovationType: 'incremental', resources: 100, status: 'red-flag' }),
        makeProject('i2', { innovationType: 'incremental', resources: 50 }),
      ],
      BUCKETS,
    );

    expect(result.buckets[0]).toMatchObject({ bucketName: 'Incremental', targetPercent: 70, projectCount: 2, resources: 150 });
  });
});
