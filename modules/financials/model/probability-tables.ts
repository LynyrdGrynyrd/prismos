/**
 * Cooper's published routes to the ECV probabilities (2023, sec. 5): Table 1 for Pc and Table 2
 * (`calculateTechProbability`) for Pt, both assessed at the beginning of Development. Pv and Pf have
 * no published table; Cooper's method for them is the modified Delphi.
 *
 * Every title, name and descriptor here is as printed (journal p.83, read at 300 dpi:
 * docs/research/sources/cooper-equation-registry/EXACT-READINGS-2023.md, sections 1 and 2), apart from
 * three printing slips, corrected: "probably Insufficient" (Table 2), "distributions system" and
 * "market salesforce knowledge" (Table 1). Quotes are straight, as in that transcription.
 */

/** Table 1's printed title. */
export const PC_TABLE_TITLE =
  'Table 1. Probability of Commercial Success Predicted by Two Factors - Assessed at the Beginning of Development.';

/**
 * Published success rates of launched products, shown beside Table 1 as the outside view. Pc is
 * commercial success given technical success, and Cooper's ECV tree launches every technically
 * successful project, so "of launched products" is the matching class; it leans high where
 * projects stop between technical success and launch (report 32, section 4). Shown as
 * published: no band, default or Pc is drawn from them.
 *
 * @see Markham, S.K. & Lee, H. (2013). "Product Development and Management Association's 2012
 *   Comparative Performance Assessment Study." JPIM 30(3), 408-429. DOI 10.1111/jpim.12025.
 * @see Lee, H. & Markham, S.K. (2016). "PDMA Comparative Performance Assessment Study (CPAS):
 *   Methods and Future Research Directions." JPIM 33(S1), 3-19. DOI 10.1111/jpim.12358. Its sector
 *   rows were not read there: they are quoted from Rutkowski, I.P. (2022). "How to Measure the
 *   Success or Failure Rate of a New Product Strategy in Competitive Markets." Marketing of
 *   Scientific and Research Organizations 45(3), 27-44, Table 2. DOI 10.2478/minib-2022-0014.
 *   That table prints no denominator, year or sector n: "of launched products" is assumed from the
 *   study's headline measure (report 32).
 */
export const LAUNCHED_SUCCESS_RATES = [
  { label: 'PDMA 2012, all industries', rate: 0.61, source: 'Markham & Lee (2013)' },
  { label: 'PDMA 2012, chemicals', rate: 0.56, source: 'Lee & Markham (2016), via Rutkowski (2022)' },
  { label: 'PDMA 2012, other materials', rate: 0.61, source: 'Lee & Markham (2016), via Rutkowski (2022)' },
] as const;

/** Table 2's printed title. */
export const PT_TABLE_TITLE =
  'Table 2. Probability of Technical Success Predicted by Four Key Factors - Assessed at the Beginning of Development.';

/**
 * Table 2's four factors, each scored 1-10 with 10 the favourable end, keyed as
 * `calculateTechProbability` takes them, with Cooper's descriptors at 1, 4, 7 and 10.
 */
export const TECH_FACTORS = [
  {
    key: 'techGap',
    name: 'Technical "Gap"',
    anchors: [
      'Large gap between current practice & objective; must invent new science',
      '"Order of magnitude" technology change needed',
      'Step change only; short of "order of magnitude"',
      'Incremental improvement; more an engineering repackage',
    ],
  },
  {
    key: 'complexity',
    name: 'Project Complexity',
    anchors: [
      'Difficult to define a solution; many technical hurdles',
      'Can envision a solution, but many technical hurdles',
      'A technical challenge but "do-able"; can envision a solution & solutions to hurdles',
      'Straightforward technically',
    ],
  },
  {
    key: 'skillBase',
    name: 'Technology Skill Base',
    anchors: [
      'Technology new to the business/company; (almost) no technology skills in-house',
      'Some technology experience & skills, but probably insufficient',
      'Technology is selectively practiced in the business or company',
      'Technology is widely practiced in business or company; we have the skills, knowledge & experience',
    ],
  },
  {
    key: 'peopleAndFacilities',
    name: 'Availability of People & Facilities',
    anchors: [
      'No appropriate RD&E people or facilities in the business; must hire and/or build',
      'Acknowledged shortage in key RD&E areas',
      'RD&E resources are available, but are in strong demand; a challenge to access them – must plan & resource in advance',
      'The right RD&E people & facilities are immediately available',
    ],
  },
] as const;
export type TechFactorKey = (typeof TECH_FACTORS)[number]['key'];

/** The scores Table 2 describes, in the order of each factor's `anchors`. */
export const TECH_ANCHOR_SCORES = [1, 4, 7, 10] as const;

/** Table 1's columns: how much the product stands out to customers, in the table's order. */
export const PRODUCT_ADVANTAGE_LEVELS = ['me-too', 'somewhat-superior', 'customer-energizer'] as const;
export type ProductAdvantageLevel = (typeof PRODUCT_ADVANTAGE_LEVELS)[number];

/** Table 1's rows: how well the project uses what the firm already does, and how familiar the area is. */
export const LEVERAGE_LEVELS = ['low', 'moderate', 'high'] as const;
export type LeverageLevel = (typeof LEVERAGE_LEVELS)[number];

/**
 * Table 1's column and row headings, each with its bullets. The printed headings also give each
 * level's score (0, 5 or 10 out of 10); the picker offers only the three levels, so the scores are
 * left off.
 */
export const PRODUCT_ADVANTAGE: Record<ProductAdvantageLevel, { label: string; bullets: readonly string[] }> = {
  'me-too': {
    label: '"Me Too" Product',
    bullets: ['Essentially the same as the competition; no "wow" factor for customer', 'No compelling value proposition', 'No unique customer benefits'],
  },
  'somewhat-superior': {
    label: 'Somewhat Superior Product',
    bullets: ['Somewhat different than competition', 'Modest value proposition, but no real customer "wow" factor', 'Has benefits for customer, not really unique nor strong'],
  },
  'customer-energizer': {
    label: 'Customer Energizer Product',
    bullets: ['Clearly differentiated from competitive products', 'A strong compelling value proposition; creates a clear "wow" from customer', 'Offers unique benefits to the customer'],
  },
};

export const LEVERAGE: Record<LeverageLevel, { label: string; bullets: readonly string[] }> = {
  high: {
    label: 'High Leverage, Familiar Area',
    bullets: [
      'Not a new market for us',
      'Have served these customer needs & made these types of products before… very familiar',
      'Leverages our salesforce & distribution system',
      'We have good market knowledge here',
    ],
  },
  moderate: {
    label: 'Moderate Leverage, Somewhat Familiar',
    bullets: [
      'Somewhat of a new market for us',
      'Have not served these exact customer needs & nor made exactly these types of products before, but similar ones',
      'Somewhat leverages our salesforce & distribution system',
      'We have some market knowledge here',
    ],
  },
  low: {
    label: 'Low Leverage, New & Unfamiliar Area',
    bullets: [
      'A totally new market for us',
      'Have not served these customer needs nor made these types of products before… quite new to us',
      'Does not leverage our salesforce & distribution system',
      'We have little/no market knowledge here',
    ],
  },
};

/**
 * Table 1's cells, percent. The table's note gives 54.8% as the average probability of success. It is
 * not the cells' mean (40.5%), and it equals NewProd's model constant converted at t(186), 0.33 / 2.73
 * → 54.80%: probably a model output, not an observed base rate (a PrismOS reading; Cooper does not say).
 * Do not cite it as a base rate.
 */
const PC_TABLE_PERCENT: Record<LeverageLevel, Record<ProductAdvantageLevel, number>> = {
  high: { 'me-too': 27.0, 'somewhat-superior': 61.6, 'customer-energizer': 88.5 },
  moderate: { 'me-too': 10.7, 'somewhat-superior': 36.9, 'customer-energizer': 71.7 },
  low: { 'me-too': 3.1, 'somewhat-superior': 16.8, 'customer-energizer': 47.8 },
};

/**
 * Pc (0-1), the probability of commercial success given technical success, from Cooper's Table 1.
 * The table gives only these nine cells and no rule between them, so the inputs are its levels.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High
 *   Uncertainty Exists." IEEE Engineering Management Review 51(2), 75–87, Table 1 (journal p.83).
 */
export function commercialProbabilityFromTable(advantage: ProductAdvantageLevel, leverage: LeverageLevel): number {
  return PC_TABLE_PERCENT[leverage][advantage] / 100;
}

/**
 * Pd (0-1) from Pt and Pv: Table 2's Pt covers development and validation together, so Pd = Pt / Pv.
 * Null when Pv is 0 or below Pt, as a probability cannot pass 100%.
 *
 * @see Cooper, R.G. (2023). IEEE Engineering Management Review 51(2), journal pp.79-80: the Robo-Picker
 *   case's development success, "62.5% (a calculated number: 0.50/0.80)".
 */
export function developmentProbability(pt: number, pv: number): number | null {
  if (pv <= 0 || pt > pv) return null;
  return pt / pv;
}
