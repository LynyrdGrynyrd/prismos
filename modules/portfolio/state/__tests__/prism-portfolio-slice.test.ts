import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataAccessLayer } from '@/composition/data/dal';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { useStore } from '@/composition/store/index';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';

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

describe('settings saves say whether they were stored (C-17)', () => {
  const upsert = vi.fn<(portfolio: Portfolio) => Promise<void>>();
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setDAL({ portfolio: { upsert, get: () => Promise.resolve(null) } } as unknown as DataAccessLayer);
  });
  afterEach(() => {
    resetDALForTests();
    vi.restoreAllMocks();
  });

  it('resolves true once the portfolio record is written', async () => {
    upsert.mockResolvedValueOnce(undefined);
    await expect(useStore.getState().updateDiscountRate(0.07)).resolves.toBe(true);
  });

  it('resolves false when the write is refused, as an unreadable stored record is', async () => {
    upsert.mockRejectedValueOnce(new Error('"prismos-prism-portfolio" could not be read'));
    await expect(useStore.getState().updateNpviLookbackYears(7)).resolves.toBe(false);
  });
});
