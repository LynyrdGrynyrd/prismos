/**
 * Cooper's published routes to the ECV probabilities (2023, sec. 5): Table 1 for Pc and Table 2
 * (`calculateTechProbability`) for Pt, both assessed at the beginning of Development. Pv and Pf have
 * no published table; Cooper's method for them is the modified Delphi.
 */

/**
 * Table 2's four factors, each scored 1-10 with 10 the favourable end, keyed as
 * `calculateTechProbability` takes them, with Cooper's descriptors at 1, 4, 7 and 10 (journal p.83),
 * read at 300 dpi. Printing slips are corrected: "probably Insufficient" and "&" for "and".
 */
export const TECH_FACTORS = [
  {
    key: 'techGap',
    name: 'Technical Gap',
    anchors: [
      'Large gap between current practice and objective; must invent new science',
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
      'A technical challenge but "do-able"; can envision a solution and solutions to hurdles',
      'Straightforward technically',
    ],
  },
  {
    key: 'skillBase',
    name: 'Technology Skill Base',
    anchors: [
      'Technology new to the business or company; (almost) no technology skills in-house',
      'Some technology experience and skills, but probably insufficient',
      'Technology is selectively practiced in the business or company',
      'Technology is widely practiced in the business or company; we have the skills, knowledge and experience',
    ],
  },
  {
    key: 'peopleAndFacilities',
    name: 'Availability of People & Facilities',
    anchors: [
      'No appropriate RD&E people or facilities in the business; must hire and/or build',
      'Acknowledged shortage in key RD&E areas',
      'RD&E resources are available, but are in strong demand; a challenge to access them, so plan and resource in advance',
      'The right RD&E people and facilities are immediately available',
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
 * Table 1's column and row headings with their descriptions (journal p.83), read at 300 dpi.
 * Printing slips are corrected: "distributions system" and "market salesforce knowledge".
 */
export const PRODUCT_ADVANTAGE: Record<ProductAdvantageLevel, { label: string; description: string }> = {
  'me-too': {
    label: 'Me Too',
    description: 'Essentially the same as the competition; no "wow" factor for the customer. No compelling value proposition. No unique customer benefits.',
  },
  'somewhat-superior': {
    label: 'Somewhat Superior',
    description: 'Somewhat different than the competition. A modest value proposition, but no real customer "wow" factor. Has benefits for the customer, not really unique nor strong.',
  },
  'customer-energizer': {
    label: 'Customer Energizer',
    description: 'Clearly differentiated from competitive products. A strong, compelling value proposition; creates a clear "wow" from the customer. Offers unique benefits to the customer.',
  },
};

export const LEVERAGE: Record<LeverageLevel, { label: string; description: string }> = {
  high: {
    label: 'High Leverage, Familiar Area',
    description: 'Not a new market for us. Have served these customer needs and made these types of products before. Leverages our salesforce and distribution system. We have good market knowledge here.',
  },
  moderate: {
    label: 'Moderate Leverage, Somewhat Familiar',
    description: 'Somewhat of a new market for us. Have not served these exact needs nor made exactly these products before, but similar ones. Somewhat leverages our salesforce and distribution system. We have some market knowledge here.',
  },
  low: {
    label: 'Low Leverage, New & Unfamiliar Area',
    description: 'A totally new market for us. Have not served these needs nor made these products before. Does not leverage our salesforce and distribution system. We have little or no market knowledge here.',
  },
};

/** Table 1's cells, percent. The table's note gives 54.8% as the average: a base rate, not the cells' mean. */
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
