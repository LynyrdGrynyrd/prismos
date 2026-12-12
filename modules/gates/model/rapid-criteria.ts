/**
 * What each RAPID gate reviews an AI-adoption project on (S-12). Fixed here rather than set in
 * Settings: the portfolio's gate templates are keyed by gate number and written for product
 * projects. The wording is PrismOS's reading of the paper.
 *
 * @see Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE EMR, early access
 *   (Gate 1, Screen AI Ideas: strategic fit, economic value, technical feasibility; Gate 2, Decision to Acquire AI Solution: the
 *   business case with SPARK alongside the financials; Gate 3, Go to Pilots: the Stage 2 tests and the updated business case;
 *   Stage 4 tracks performance against the Stage 2 metrics).
 */
export const RAPID_GATE_CRITERIA: Readonly<Record<number, readonly string[]>> = {
  1: ['Strategic fit', 'Economic value', 'Technical feasibility'],
  2: ['Business case with a full cost analysis', 'SPARK scorecard'],
  3: ['Stage 2 tests: proof of concept, alpha and beta', 'Updated business case'],
  4: ['Pilot performance', 'User adoption', 'Return on investment'],
};
