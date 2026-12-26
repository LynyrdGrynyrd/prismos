/**
 * One sentence for each term a screen uses before it explains it. The source is GLOSSARY.md, "Terms
 * the screens define": change both, or the test beside this file fails.
 */
export const TERMS = {
  PRISM: "Cooper's scorecard for a new product: 7 criteria and 20 questions, each scored 1 to 10, that add up to a score out of 100.",
  ECV: 'Expected commercial value: what a project is worth on average, counting the chance that it fails and the money still to be spent.',
  PI: 'Productivity index: the ECV divided by the investment still to be made, used to rank projects for funding.',
  Ps: 'Probability of success: the chance that a project succeeds both technically and in the market.',
  'Chance of a gain':
    'How likely the project is to earn more than it still costs, from the chance of each stage, the payoff and the costs on its Financials page; the PRISM score plays no part.',
  'Ps (PRISM estimate)':
    'The chance of success read from the PRISM score alone, set against examples Cooper published; the chances, payoff and costs on the Financials page play no part.',
  NPVI: "New Product Vitality Index: the share of a year's sales that comes from products launched in the last few years.",
  TRL: 'Technology Readiness Level: how proven the technology is, from 1 (basic principles) to 9 (proven in use).',
  MRL: 'Manufacturing Readiness Level: how ready production is, from 1 (basic needs known) to 10 (full-rate production).',
  VBS: "Value-Based Scorecard: Cooper and Sommer's ten items on strategy, reward and the odds of winning, scored out of 100.",
  LCA: "Life cycle assessment: a study of a product's effects on the environment from raw material to disposal.",
  'Red flag': 'A project raised for attention between two gates because its plan no longer holds.',
  Premortem: 'A meeting that supposes the project has already failed, where each person writes down why before anyone speaks.',
  Incremental: 'A modification, a cost reduction or a line extension of a product you already sell.',
  Adjacent: 'A product line that is new to your company, in a market or a technology close to what you know.',
  Transformational: 'A product that takes your company into a new market with a new technology.',
  Radical: 'A product that is new to the world, for a market that does not exist yet.',
} as const;

export type TermId = keyof typeof TERMS;

const ABBREVIATIONS = (Object.keys(TERMS) as TermId[]).filter((id) => /^[A-Z]+s?$/.test(id));

/** Splits a text at the abbreviations in the list: the odd parts are terms. */
export function splitAtTerms(text: string): string[] {
  return text.split(new RegExp(`\\b(${ABBREVIATIONS.join('|')})\\b`));
}

/** The first abbreviation of the list in a label, if any. */
export function termIn(text: string): TermId | undefined {
  return splitAtTerms(text)[1] as TermId | undefined;
}
