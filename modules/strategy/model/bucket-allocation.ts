import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject } from '@/modules/projects/model';
import type { StrategicBucket } from './strategic-buckets';

/**
 * Groups active projects into strategic buckets and computes actual vs. target
 * allocation percentages.
 *
 * Matching: bucket.name.toLowerCase() is compared to project.innovationType.
 * e.g. bucket "Incremental" → matches innovationType 'incremental'.
 * Projects whose innovationType does not match any bucket name are excluded
 * from allocation totals (logged nowhere — pure function).
 *
 * ECV-based allocation: actual % = bucketTotalEcv / portfolioTotalEcv.
 * When portfolioTotalEcv is 0 (or all ECVs are negative summing to 0),
 * actual % falls back to count-based allocation.
 *
 * @see Cooper, R.G. (2024). "Strategic Buckets." PDMA.
 */
export function calculateBucketAllocation(
  projects: PrismProject[],
  buckets: StrategicBucket[],
): {
  bucketId: string;
  bucketName: string;
  targetPercent: number;
  actualPercent: number;
  projectCount: number;
  totalEcv: number;
}[] {
  const active = projects.filter(isActiveProject);

  // Build a lookup: normalised bucket name → bucket
  const bucketByType = new Map<string, StrategicBucket>();
  for (const b of buckets) {
    bucketByType.set(b.name.toLowerCase(), b);
  }

  // Accumulate per-bucket stats
  const countMap = new Map<string, number>();
  const ecvMap = new Map<string, number>();
  for (const b of buckets) {
    countMap.set(b.id, 0);
    ecvMap.set(b.id, 0);
  }

  for (const project of active) {
    const bucket = bucketByType.get(project.innovationType.toLowerCase());
    if (!bucket) continue;
    countMap.set(bucket.id, (countMap.get(bucket.id) ?? 0) + 1);
    ecvMap.set(bucket.id, (ecvMap.get(bucket.id) ?? 0) + (project.financials.ecv ?? 0));
  }

  // Portfolio total ECV (only buckets that matched)
  const portfolioTotalEcv = Array.from(ecvMap.values()).reduce((s, v) => s + v, 0);
  const useCountFallback = portfolioTotalEcv === 0;
  // Projects in a bucket, the same set the ECV total covers.
  const totalCount = Array.from(countMap.values()).reduce((s, n) => s + n, 0);

  return buckets.map((b) => {
    const bucketEcv = ecvMap.get(b.id) ?? 0;
    const bucketCount = countMap.get(b.id) ?? 0;
    let actualPercent: number;
    if (useCountFallback) {
      actualPercent = totalCount === 0 ? 0 : (bucketCount / totalCount) * 100;
    } else {
      actualPercent = (bucketEcv / portfolioTotalEcv) * 100;
    }
    return {
      bucketId: b.id,
      bucketName: b.name,
      targetPercent: b.targetAllocationPercent,
      actualPercent,
      projectCount: bucketCount,
      totalEcv: bucketEcv,
    };
  });
}
