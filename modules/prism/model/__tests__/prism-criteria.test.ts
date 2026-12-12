import { describe, expect, it } from 'vitest';
import { PRISM_CRITERIA, assertCriterionWeightSum, assertSubFactorWeightSums } from '../prism-criteria';

// Copied from docs/research/wiki/prism-scoring.md, "Complete Sub-Factor Reference" (Cooper's wording, P-14).
const COOPER_SUB_FACTORS = [
  ['PA1', 'Unique features or functionality', 4.0],
  ['PA2', 'Superior quality or performance vs. competitors', 3.0],
  ['PA3', 'Better value proposition for customers', 3.0],
  ['MA1', 'Market size and potential', 3.5],
  ['MA2', 'Market growth rate', 3.5],
  ['MA3', 'Lack of intense competition, weak competitors', 3.0],
  ['LMS1', 'Fit with current distribution channels', 4.0],
  ['LMS2', 'Leverages marketing strengths & competencies', 3.0],
  ['LMS3', 'Compatibility with current marketing strategies', 3.0],
  ['LTS1', 'Compatibility with existing manufacturing facilities', 4.0],
  ['LTS2', 'Fit with current engineering and R&D resources', 3.0],
  ['LTS3', 'Alignment with technological know-how', 3.0],
  ['CNL1', 'Importance and urgency of customer problem', 4.0],
  ['CNL2', 'Clarity of need in the market', 3.0],
  ['CNL3', 'Size of customer base with this need', 3.0],
  ['TF1', 'Size of the technical gap', 4.0],
  ['TF2', 'No technical hurdles that cannot be overcome', 3.0],
  ['TF3', 'Availability of necessary technical resources', 3.0],
  ['EF1', 'Minimal potential regulatory hurdles', 5.0],
  ['EF2', 'Time and costs for approvals expected to be low', 5.0],
];

describe('PRISM criteria', () => {
  it("names the 20 sub-factors in Cooper's wording, with his weights", () => {
    const ours = PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => [sf.id, sf.name, sf.weight]));
    expect(ours).toEqual(COOPER_SUB_FACTORS);
  });

  it('keeps the criterion weights and every sub-factor set summing to 10', () => {
    expect(PRISM_CRITERIA.map((c) => [c.id, c.weight])).toEqual([
      ['PA', 2.8], ['MA', 1.8], ['LMS', 1.4], ['LTS', 1.4], ['CNL', 1.4], ['TF', 0.8], ['EF', 0.4],
    ]);
    expect(assertCriterionWeightSum(PRISM_CRITERIA)).toBe(true);
    expect(assertSubFactorWeightSums(PRISM_CRITERIA)).toBe(true);
  });

  it('gives every sub-factor guidance for a low and a high score', () => {
    for (const sf of PRISM_CRITERIA.flatMap((c) => c.subFactors)) {
      expect(sf.lowGuidance, sf.id).not.toBe('');
      expect(sf.highGuidance, sf.id).not.toBe('');
    }
  });
});
