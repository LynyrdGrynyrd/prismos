import { describe, expect, it } from 'vitest';
import {
  commercialProbabilityFromTable,
  developmentProbability,
  LEVERAGE,
  LEVERAGE_LEVELS,
  PC_TABLE_TITLE,
  PRODUCT_ADVANTAGE,
  PRODUCT_ADVANTAGE_LEVELS,
  PT_TABLE_TITLE,
  TECH_FACTORS,
} from '../probability-tables';

describe("Cooper's Table 1: Pc from product advantage and resource leverage & newness", () => {
  // Cooper (2023), IEEE EMR 51(2), Table 1 (journal p.83), as read from the page image in the registry.
  it.each([
    ['high', 'me-too', 0.27],
    ['high', 'somewhat-superior', 0.616],
    ['high', 'customer-energizer', 0.885],
    ['moderate', 'me-too', 0.107],
    ['moderate', 'somewhat-superior', 0.369],
    ['moderate', 'customer-energizer', 0.717],
    ['low', 'me-too', 0.031],
    ['low', 'somewhat-superior', 0.168],
    ['low', 'customer-energizer', 0.478],
  ] as const)('%s leverage, %s → %s', (leverage, advantage, pc) => {
    expect(commercialProbabilityFromTable(advantage, leverage)).toBeCloseTo(pc, 10);
  });

  it('has three levels on each side, in the table order', () => {
    expect(PRODUCT_ADVANTAGE_LEVELS).toEqual(['me-too', 'somewhat-superior', 'customer-energizer']);
    expect(LEVERAGE_LEVELS).toEqual(['low', 'moderate', 'high']);
  });
});

describe('Pd = Pt / Pv', () => {
  it("gives the paper's case: 0.50 / 0.80 = 0.625", () => {
    expect(developmentProbability(0.5, 0.8)).toBeCloseTo(0.625, 10);
  });

  it('has no Pd when Pv is 0 or below Pt, as Pd cannot pass 100%', () => {
    expect(developmentProbability(0.5, 0)).toBeNull();
    expect(developmentProbability(0.6, 0.5)).toBeNull();
    expect(developmentProbability(0.5, 0.5)).toBe(1);
  });
});

// Cooper (2023), journal p.83, as printed: docs/research/sources/cooper-equation-registry/EXACT-READINGS-2023.md,
// sections 1 and 2. Only three printing slips are corrected: "probably Insufficient", "distributions system" and
// "market salesforce knowledge".
describe('Tables 1 and 2 in the wording Cooper printed', () => {
  it('has the printed titles, which say when the tables apply', () => {
    expect(PC_TABLE_TITLE).toBe('Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development.');
    expect(PT_TABLE_TITLE).toBe('Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development.');
  });

  it("has Table 2's factor names and its descriptors at 1, 4, 7 and 10", () => {
    expect(TECH_FACTORS.map(({ name, anchors }) => [name, anchors])).toEqual([
      ['Technical "Gap"', [
        'Large gap between current practice & objective; must invent new science',
        '"Order of magnitude" technology change needed',
        'Step change only; short of "order of magnitude"',
        'Incremental improvement; more an engineering repackage',
      ]],
      ['Project Complexity', [
        'Difficult to define a solution; many technical hurdles',
        'Can envision a solution, but many technical hurdles',
        'A technical challenge but "do-able"; can envision a solution & solutions to hurdles',
        'Straightforward technically',
      ]],
      ['Technology Skill Base', [
        'Technology new to the business/company; (almost) no technology skills in-house',
        'Some technology experience & skills, but probably insufficient',
        'Technology is selectively practiced in the business or company',
        'Technology is widely practiced in business or company; we have the skills, knowledge & experience',
      ]],
      ['Availability of People & Facilities', [
        'No appropriate RD&E people or facilities in the business; must hire and/or build',
        'Acknowledged shortage in key RD&E areas',
        'RD&E resources are available, but are in strong demand; a challenge to access them – must plan & resource in advance',
        'The right RD&E people & facilities are immediately available',
      ]],
    ]);
  });

  it("has Table 1's level names and their bullets", () => {
    expect(PRODUCT_ADVANTAGE_LEVELS.map((level) => PRODUCT_ADVANTAGE[level])).toEqual([
      { label: '"Me Too" Product', bullets: ['Essentially the same as the competition; no "wow" factor for customer', 'No compelling value proposition', 'No unique customer benefits'] },
      { label: 'Somewhat Superior Product', bullets: ['Somewhat different than competition', 'Modest value proposition, but no real customer "wow" factor', 'Has benefits for customer, not really unique nor strong'] },
      { label: 'Customer Energizer Product', bullets: ['Clearly differentiated from competitive products', 'A strong compelling value proposition; creates a clear "wow" from customer', 'Offers unique benefits to the customer'] },
    ]);
    expect(LEVERAGE_LEVELS.map((level) => LEVERAGE[level])).toEqual([
      {
        label: 'Low Leverage, New & Unfamiliar Area',
        bullets: [
          'A totally new market for us',
          'Have not served these customer needs nor made these types of products before… quite new to us',
          'Does not leverage our salesforce & distribution system',
          'We have little/no market knowledge here',
        ],
      },
      {
        label: 'Moderate Leverage, Somewhat Familiar',
        bullets: [
          'Somewhat of a new market for us',
          'Have not served these exact customer needs & nor made exactly these types of products before, but similar ones',
          'Somewhat leverages our salesforce & distribution system',
          'We have some market knowledge here',
        ],
      },
      {
        label: 'High Leverage, Familiar Area',
        bullets: [
          'Not a new market for us',
          'Have served these customer needs & made these types of products before… very familiar',
          'Leverages our salesforce & distribution system',
          'We have good market knowledge here',
        ],
      },
    ]);
  });
});
