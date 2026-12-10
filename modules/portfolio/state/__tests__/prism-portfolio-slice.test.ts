import { describe, expect, it } from 'vitest';
import { useStore } from '@/composition/store/index';

describe('default portfolio settings', () => {
  it("asks Gate 3 for Cooper's 65-point PRISM score, not a Ps percentage (P-07)", () => {
    const gate3 = useStore.getState().portfolioSettings.gateTemplates['3'];
    expect(gate3?.shouldMeet).toContain('PRISM score ≥ 65');
    expect(gate3?.shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
  });

  it('asks Gate 2 for the same 65-point score', () => {
    const gate2 = useStore.getState().portfolioSettings.gateTemplates['2'];
    expect(gate2?.shouldMeet).toContain('PRISM score ≥ 65');
    expect(gate2?.shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
  });
});
