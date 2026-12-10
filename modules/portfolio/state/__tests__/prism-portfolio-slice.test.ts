import { describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store/index';

describe('default portfolio settings', () => {
  it("asks Gate 3 for Cooper's 65-point PRISM score, not a Ps percentage (P-07)", () => {
    const gate3 = useStore.getState().portfolioSettings.gateTemplates['3'];
    expect(gate3?.shouldMeet).toContain('PRISM score ≥ 65');
    expect(gate3?.shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
  });
});
