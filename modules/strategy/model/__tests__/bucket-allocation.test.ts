/**
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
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
    ecv = 1000,
    status = 'active',
  }: { innovationType?: PrismProject['innovationType']; ecv?: number; status?: PrismProject['status'] } = {},
): PrismProject {
  const base = baseProject({ gate: 3 });
  return { ...base, id, innovationType, status, financials: { ...base.financials, ecv } };
}

function makeBucket(id: string, name: string, targetPercent: number): StrategicBucket {
  return { id, name, targetAllocationPercent: targetPercent, color: '#000000' };
}

describe('calculateBucketAllocation', () => {
  const buckets = [
    makeBucket('b1', 'Incremental', 70),
    makeBucket('b2', 'Adjacent', 20),
    makeBucket('b3', 'Transformational', 10),
  ];

  // When no ECV exists yet (all Gate 1), shares fall back to counts. They must use the
  // same denominator as the ECV shares: projects in a bucket, not every active project.
  it('count fallback shares add up to 100% when some projects fit no bucket', () => {
    const projects = [
      makeProject('i1', { innovationType: 'incremental', ecv: 0 }),
      makeProject('a1', { innovationType: 'adjacent', ecv: 0 }),
      makeProject('r1', { innovationType: 'radical', ecv: 0 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const total = result.reduce((sum, r) => sum + r.actualPercent, 0);
    expect(total).toBeCloseTo(100, 5);
    expect(result.find((r) => r.bucketName === 'Incremental')?.actualPercent).toBeCloseTo(50, 5);
  });

  it('returns one entry per bucket even with empty project list', () => {
    const result = calculateBucketAllocation([], buckets);
    expect(result).toHaveLength(3);
    expect(result.every((r) => r.projectCount === 0)).toBe(true);
    expect(result.every((r) => r.actualPercent === 0)).toBe(true);
  });

  it('ECV-weighted allocation: 1 incremental ($1000 ECV) vs 1 adjacent ($1000 ECV) → 50/50', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000 }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(50, 3);
    expect(adj.actualPercent).toBeCloseTo(50, 3);
  });

  it('ECV-weighted allocation: incremental has 3× the ECV of adjacent → 75/25', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 3000 }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(75, 3);
    expect(adj.actualPercent).toBeCloseTo(25, 3);
  });

  it('falls back to count-based allocation when all ECVs are 0', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 0 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 0 }),
      makeProject('p3', { innovationType: 'adjacent', ecv: 0 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    // 2 incremental out of 3 total active → 66.7%
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(inc.actualPercent).toBeCloseTo(66.67, 1);
    expect(adj.actualPercent).toBeCloseTo(33.33, 1);
  });

  it('excludes killed projects from allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000, status: 'killed' }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    const adj = result.find((r) => r.bucketId === 'b2')!;
    // Only p2 active → all allocation to adjacent
    expect(inc.actualPercent).toBeCloseTo(0, 3);
    expect(adj.actualPercent).toBeCloseTo(100, 3);
  });

  it('excludes completed projects from allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 5000, status: 'completed' }),
      makeProject('p2', { innovationType: 'adjacent', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const adj = result.find((r) => r.bucketId === 'b2')!;
    expect(adj.actualPercent).toBeCloseTo(100, 3);
  });

  it('includes on-hold and red-flag projects in active allocation', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 1000, status: 'on-hold' }),
      makeProject('p2', { innovationType: 'incremental', ecv: 1000, status: 'red-flag' }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    expect(inc.projectCount).toBe(2);
    expect(inc.actualPercent).toBeCloseTo(100, 3);
  });

  it('projects whose innovationType does not match any bucket are excluded from totals', () => {
    // 'radical' does not match any of our 3 buckets
    const projects = [
      makeProject('p1', { innovationType: 'radical', ecv: 99999 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 1000 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    const inc = result.find((r) => r.bucketId === 'b1')!;
    // radical is excluded from allocation → incremental gets 100%
    expect(inc.actualPercent).toBeCloseTo(100, 3);
  });

  it('targetPercent values are preserved from buckets definition', () => {
    const result = calculateBucketAllocation([], buckets);
    expect(result.find((r) => r.bucketId === 'b1')?.targetPercent).toBe(70);
    expect(result.find((r) => r.bucketId === 'b2')?.targetPercent).toBe(20);
    expect(result.find((r) => r.bucketId === 'b3')?.targetPercent).toBe(10);
  });

  it('totalEcv per bucket is correctly summed', () => {
    const projects = [
      makeProject('p1', { innovationType: 'incremental', ecv: 500 }),
      makeProject('p2', { innovationType: 'incremental', ecv: 300 }),
      makeProject('p3', { innovationType: 'adjacent', ecv: 200 }),
    ];
    const result = calculateBucketAllocation(projects, buckets);
    expect(result.find((r) => r.bucketId === 'b1')?.totalEcv).toBe(800);
    expect(result.find((r) => r.bucketId === 'b2')?.totalEcv).toBe(200);
  });
});

describe('projects without an ECV (Gate 1)', () => {
  function gateOne(id: string): PrismProject {
    const project = makeProject(id, { ecv: 0 });
    return { ...project, gateNumber: 1, financials: { ...project.financials, ecv: null } };
  }

  it('calculateBucketAllocation adds nothing to the bucket ECV', () => {
    const buckets = [makeBucket('inc', 'Incremental', 100)];
    const [bucket] = calculateBucketAllocation([makeProject('a', { ecv: 500 }), gateOne('g1')], buckets);
    expect(bucket!.totalEcv).toBe(500);
  });
});
