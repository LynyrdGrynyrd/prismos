import { describe, expect, it } from 'vitest';
import { LCA_STATUS_LABELS } from '../project-labels';
import { LcaStatusSchema, PrismProjectSchema } from '../prism-project';

describe('LCA status (G-13)', () => {
  it('runs from preliminary to full to updated with test data, and none', () => {
    expect(LcaStatusSchema.options).toEqual(['none', 'preliminary', 'full', 'updated-with-test-data']);
    expect(LcaStatusSchema.options.map((s) => LCA_STATUS_LABELS[s])).toEqual(['No LCA yet', 'Preliminary', 'Full', 'Updated with test data']);
  });

  it('is an absent-or-set key on a project, and an unknown status is rejected', () => {
    expect(PrismProjectSchema.shape.lcaStatus.safeParse('full').success).toBe(true);
    expect(PrismProjectSchema.shape.lcaStatus.safeParse('done').success).toBe(false);
    // Absent, never undefined (AGENTS.md).
    expect(PrismProjectSchema.shape.lcaStatus.safeParse(undefined).success).toBe(false);
  });
});
