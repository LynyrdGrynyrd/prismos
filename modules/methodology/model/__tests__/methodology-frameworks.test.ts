import { describe, expect, it } from 'vitest';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import { getFrameworkById, METHODOLOGY_FRAMEWORKS } from '../methodology-frameworks';

describe('the PRISM methodology entry (P-09)', () => {
  const theory = getFrameworkById('prism')!.theory;

  it('scores each criterion 1-10', () => {
    expect(theory).toContain('scores each criterion 1-10');
  });

  it("says the default reproduces Cooper's 2025 data, and what 2026 changed", () => {
    expect(theory).toContain('2025');
    expect(theory).toContain('2026');
    expect(theory).toContain('15-18 points');
    expect(theory).toContain('project type');
    expect(theory).toContain('relative index');
  });

  it('shows Ps as a whole percent', () => {
    expect(theory).toContain('71.26 gives 80%, where the 2025 conversion gives 65%');
    expect(theory).not.toMatch(/\d+\.\d+%/);
  });
});

describe('the Ps disclaimer in framework texts (C-36)', () => {
  it('gives the PRISM formula notes PS_DISCLAIMER, not a hand-typed wording', () => {
    expect(getFrameworkById('prism')!.formula.notes).toContain(PS_DISCLAIMER);
  });

  it('has no other wording of the disclaimer in any framework', () => {
    const texts = METHODOLOGY_FRAMEWORKS.flatMap((f) => [f.theory, f.formula.notes ?? '']).map((text) => text.replaceAll(PS_DISCLAIMER, ''));
    for (const text of texts) expect(text).not.toMatch(/undisclosed|not disclosed|Ps is an approximation/i);
  });
});

describe('the ECV Standard entry (C-23)', () => {
  it('defines Pts as the overall probability of success, as calculateEcvStandard does', () => {
    const pts = getFrameworkById('ecv-standard')!.formula.variables!.find((v) => v.symbol === 'Pts');
    expect(pts?.description).toBe('Overall probability of success (technical and commercial)');
  });
});

describe('the frameworks\' calls to action (C-30)', () => {
  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f] as const))('%s leads to an app page, not back to its own page', (id, framework) => {
    expect(framework.tryItHref.startsWith(`/methodology/${id}`)).toBe(false);
  });
});
