import { describe, expect, it } from 'vitest';
import { getFrameworkById } from '../methodology-frameworks';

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
