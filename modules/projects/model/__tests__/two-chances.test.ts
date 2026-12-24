import { describe, expect, it } from 'vitest';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { stageChanceAgainstPrism } from '../two-chances';

const sample = (id: string) => MATERIALS_PROJECTS.find((project) => project.id === id)!;

describe('stageChanceAgainstPrism', () => {
  it("gives the stages' chance when PRISM calls likely what they do not", () => {
    // PRISM 65%; Pc × Pd × Pv = 21%.
    expect(stageChanceAgainstPrism(sample('proj-chem-recycled-pe'))).toBe(21);
  });

  it('says nothing when both fall on one side of 50%', () => {
    expect(stageChanceAgainstPrism(sample('proj-hffr-pa6'))).toBeNull();
    expect(stageChanceAgainstPrism(sample('proj-pcr-color-concentrate'))).toBeNull();
  });

  it('says nothing without a complete scorecard, or where the chances are not in an ECV', () => {
    expect(stageChanceAgainstPrism(makeProject())).toBeNull();
    const scored = sample('proj-chem-recycled-pe');
    expect(stageChanceAgainstPrism({ ...scored, gateNumber: 1, stage: 'scoping', financials: { ...scored.financials, ecv: null } })).toBeNull();
  });
});
