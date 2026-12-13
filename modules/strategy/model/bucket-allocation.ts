import type { PrismProject } from '@/modules/projects/model';
import { isActiveProject, isProductProject } from '@/modules/projects/model';
import type { StrategicBucket } from './strategic-buckets';

export type ResourceUnit = PrismProject['financials']['resourcesRemainingUnit'];

export interface BucketShare {
  bucketId: string;
  bucketName: string;
  targetPercent: number;
  /** Share of the basis, 0-100; null when no counted project has resources remaining. */
  actualPercent: number | null;
  projectCount: number;
  /** Resources remaining in the bucket, in `unit`. */
  resources: number;
}

export interface BucketAllocation {
  buckets: BucketShare[];
  unit: ResourceUnit;
  /** Active projects left out of the basis, by reason. */
  excluded: { aiAdoption: number; onHold: number; otherUnit: number; noBucket: number };
}

/**
 * Each strategic bucket's share of resources remaining, the investment still to
 * be made (the PI denominator and the optimizer's basis).
 *
 * Counted: active product projects (not AI adoption, S-12) that are not on hold and whose
 * innovation type matches a bucket name. Dollars and person-days are never summed. The basis is
 * the unit of the projects with resources remaining: dollars if any of them uses
 * dollars, otherwise person-days (with none left, dollars if any counted project
 * uses dollars). Projects in the other unit are left out and counted. Shares are always 0-100.
 *
 * Splitting resources remaining is a PrismOS convention: Cooper splits
 * "resources" across buckets without naming a field.
 *
 * @see Cooper, R.G., Edgett, S.J. & Kleinschmidt, E.J. (2001). Portfolio Management for New Products, Ch. 3.
 */
export function calculateBucketAllocation(projects: PrismProject[], buckets: StrategicBucket[]): BucketAllocation {
  const bucketByType = new Map(buckets.map((b) => [b.name.toLowerCase(), b]));
  const active = projects.filter(isActiveProject);
  const product = active.filter(isProductProject);
  const notOnHold = product.filter((p) => p.status !== 'on-hold');
  const inBucket = notOnHold.filter((p) => bucketByType.has(p.innovationType.toLowerCase()));
  const withResources = inBucket.filter((p) => p.financials.resourcesRemaining > 0);
  const unitBasis = withResources.length > 0 ? withResources : inBucket;
  const unit: ResourceUnit = unitBasis.some((p) => p.financials.resourcesRemainingUnit === 'dollars') ? 'dollars' : 'person-days';
  const counted = inBucket.filter((p) => p.financials.resourcesRemainingUnit === unit);
  const total = counted.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);

  return {
    buckets: buckets.map((b) => {
      const mine = counted.filter((p) => bucketByType.get(p.innovationType.toLowerCase()) === b);
      const resources = mine.reduce((sum, p) => sum + p.financials.resourcesRemaining, 0);
      return {
        bucketId: b.id,
        bucketName: b.name,
        targetPercent: b.targetAllocationPercent,
        actualPercent: total === 0 ? null : (resources / total) * 100,
        projectCount: mine.length,
        resources,
      };
    }),
    unit,
    excluded: {
      aiAdoption: active.length - product.length,
      onHold: product.length - notOnHold.length,
      otherUnit: inBucket.length - counted.length,
      noBucket: notOnHold.length - inBucket.length,
    },
  };
}
