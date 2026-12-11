import { describe, expect, it } from 'vitest';
import { StrategicBucketSchema } from '../strategic-buckets';

describe('StrategicBucketSchema (S-03)', () => {
  it('drops the old color key, so older stored records and exports still parse', () => {
    const parsed = StrategicBucketSchema.parse({
      id: 'bucket-1',
      name: 'Incremental',
      targetAllocationPercent: 30,
      color: '#2563EB',
    });
    expect(parsed).toEqual({ id: 'bucket-1', name: 'Incremental', targetAllocationPercent: 30 });
    expect('color' in parsed).toBe(false);
  });
});
