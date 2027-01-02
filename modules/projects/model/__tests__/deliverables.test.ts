import { describe, expect, it } from 'vitest';
import {
  ProjectDeliverableSchema,
  deliverablesForStage,
  isSafeDeliverableUrl,
} from '../deliverables';

describe('deliverables model', () => {
  it('allows only http and https URLs with a host', () => {
    expect(isSafeDeliverableUrl('https://example.com/brief.pdf')).toBe(true);
    expect(isSafeDeliverableUrl('http://intranet.local/doc?id=1')).toBe(true);
    expect(isSafeDeliverableUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeDeliverableUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeDeliverableUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeDeliverableUrl('not-a-url')).toBe(false);
    expect(isSafeDeliverableUrl('https://')).toBe(false);
  });

  it('validates deliverables schema bounds and filters by stage', () => {
    const devDoc = ProjectDeliverableSchema.parse({
      id: 'd1',
      stage: 'development',
      title: '  Gate 3 Business Case  ',
      url: 'https://docs.example.com/g3',
      status: 'ready',
      owner: 'Ada',
      updatedAt: '2027-01-01T00:00:00.000Z',
    });
    expect(devDoc.title).toBe('Gate 3 Business Case');
    expect(ProjectDeliverableSchema.safeParse({ ...devDoc, url: 'javascript:alert(1)' }).success).toBe(false);
    expect(ProjectDeliverableSchema.safeParse({ ...devDoc, title: '   ' }).success).toBe(false);

    const testDoc = { ...devDoc, id: 'd2', stage: 'testing' as const };
    expect(deliverablesForStage([devDoc, testDoc], 'development')).toEqual([devDoc]);
    expect(deliverablesForStage(undefined, 'development')).toEqual([]);
  });
});
