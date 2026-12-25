/**
 * Success Screen (Cooper 1992): Cooper's screening equation, which weights a project's standing on
 * nine factors into a product score PS, and his conversion of a score to a probability of success.
 * A calculator only: nothing is stored, and it never feeds ECV (owner's decision, 2026-12-15).
 * Report 32 (docs/research/32-builder-packet-v2.md) shows which printed cases it reproduces.
 *
 * @see Cooper, R.G. (1992). "The NewProd System: The Industry Experience." JPIM 9, 113-127, Table 1.
 * @see docs/research/sources/builder-packet-v2/04-newprod/ARTEFACTS.md, the equations as read from the papers.
 */
import { studentTCdf } from '@/shared/lib/student-t';

export const SUCCESS_SCREEN_LABEL = 'Success Screen (Cooper 1992)';

/** Shown wherever the screen's probability shows. */
export const SUCCESS_SCREEN_DISCLAIMER =
  'Classified 73% of 179 new projects correctly (Cooper, 1992); its probabilities were never checked against outcomes. A screen, not an ECV input.';

interface ScreenForm<K extends string> {
  constant: number;
  factors: readonly { key: K; name: string; coefficient: number }[];
}

/**
 * The 1992 equation: nine factors, each a standardized score. Names are PrismOS wording of
 * Cooper's factor descriptions.
 *
 * @see Cooper, R.G. (1992). "The NewProd System: The Industry Experience." JPIM 9, 113-127, Table 1, p.117.
 */
export const SUCCESS_SCREEN_1992 = {
  constant: 0.33,
  factors: [
    { key: 'superiority', name: 'Product superiority and quality', coefficient: 1.48 },
    { key: 'economicAdvantage', name: 'Value for money to the customer', coefficient: 0.86 },
    { key: 'companyFit', name: "Fit with the company's marketing and management", coefficient: 1.19 },
    { key: 'technologyFit', name: "Fit with the company's R&D, engineering and production", coefficient: 0.23 },
    { key: 'familiarity', name: 'How close to home the project is', coefficient: 0.49 },
    { key: 'marketNeed', name: 'Size and growth of the market need', coefficient: 0.7 },
    { key: 'competition', name: 'Ease of entering the market against competitors', coefficient: 0.25 },
    { key: 'definedOpportunity', name: 'A defined product category and established market', coefficient: 0.3 },
    { key: 'projectDefinition', name: 'How well the product and project are defined', coefficient: 0.23 },
  ],
} as const satisfies ScreenForm<string>;

export type SuccessScreenFactorKey = (typeof SUCCESS_SCREEN_1992.factors)[number]['key'];

/**
 * The 1981 equation, from 195 projects, oriented as Cooper (1985) prints it: economic advantage
 * and product scope count up. Its economic coefficient is 0.772 as printed in 1981; the 1985
 * printing's 0.722 is a misprint, since only 0.772 reproduces that paper's A.C. motor case.
 *
 * @see Cooper, R.G. (1981). "An Empirically Derived New Product Project Selection Model." IEEE Transactions on Engineering Management EM-28(3), 54-61, Table III.
 * @see Cooper, R.G. (1985). "Selecting Winning New Product Projects: Using the NewProd System." JPIM 2, 34-44, Tables 1-4.
 */
export const SUCCESS_SCREEN_1981 = {
  constant: 0.328,
  factors: [
    { key: 'superiority', name: 'Product superiority and uniqueness', coefficient: 1.744 },
    { key: 'economicAdvantage', name: 'Economic advantage to the user', coefficient: 0.772 },
    { key: 'companyFit', name: 'Overall fit with company resources', coefficient: 1.138 },
    { key: 'technologyFit', name: 'Technological fit', coefficient: 0.342 },
    { key: 'newness', name: 'Newness to the firm', coefficient: -0.354 },
    { key: 'marketNeed', name: 'Market need, growth and size', coefficient: 0.801 },
    { key: 'competitiveness', name: 'Market competitiveness', coefficient: -0.301 },
    { key: 'productScope', name: 'Product scope', coefficient: 0.225 },
  ],
} as const satisfies ScreenForm<string>;

/**
 * Product score PS = constant + Σ coefficient × factor score. Positive leans to success,
 * negative to failure.
 *
 * @see Cooper, R.G. (1981). IEEE Transactions on Engineering Management EM-28, 54-61, p.58.
 */
export function screenScore<K extends string>(form: ScreenForm<K>, factorScore: (key: K) => number): number {
  return form.factors.reduce((score, factor) => score + factor.coefficient * factorScore(factor.key), form.constant);
}

/** The 1981 regression's standard error, and its residual degrees of freedom, F(8,186): Cooper's footnote names no df. */
const SCORE_STANDARD_ERROR = 2.73;
const SCORE_DEGREES_OF_FREEDOM = 186;

/**
 * Probability of success for a product score: Student's t at PS / 2.73. Cooper's 1981 footnote
 * reads "the computed t value, using a prediction interval of 2.73, yields the probabilities" and
 * names no degrees of freedom; PrismOS takes the regression's 186. A normal curve would differ by
 * under 0.09 points. Applying the 1981 rule to the 1992 model is a PrismOS reading (the 1992
 * paper prints none), which gives four of its five printed Ceram probabilities exactly and the
 * fifth within 0.8 points.
 *
 * @see Cooper, R.G. (1981). IEEE Transactions on Engineering Management EM-28, 54-61, p.59, footnote 9.
 */
export function screenProbability(score: number): number {
  return studentTCdf(score / SCORE_STANDARD_ERROR, SCORE_DEGREES_OF_FREEDOM);
}

// Acklam's rational approximation to the inverse normal CDF, relative error under 1.2e-9.
const A = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
const B = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
const C = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
const D = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
const LOW = 0.02425;

const tail = (q: number) =>
  (((((C[0]! * q + C[1]!) * q + C[2]!) * q + C[3]!) * q + C[4]!) * q + C[5]!) /
  ((((D[0]! * q + D[1]!) * q + D[2]!) * q + D[3]!) * q + 1);

/**
 * A factor's percentile among new-product projects (strictly between 0 and 100) read as a normal
 * z-score. Cooper rated 30 questions and reduced them to factor scores with a matrix he never
 * published, so PrismOS takes each factor's percentile instead (a PrismOS reading): it gives
 * Ceram's printed score within rounding (report 32).
 *
 * @see Cooper, R.G. (1992). JPIM 9, 113-127, Fig. 3 (factor percentiles against the database).
 * @see Acklam, P.J. (2003). "An algorithm for computing the inverse normal cumulative distribution function."
 */
export function percentileToZ(percentile: number): number {
  const p = percentile / 100;
  if (p < LOW) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 1 - LOW) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((A[0]! * r + A[1]!) * r + A[2]!) * r + A[3]!) * r + A[4]!) * r + A[5]!) * q) /
    (((((B[0]! * r + B[1]!) * r + B[2]!) * r + B[3]!) * r + B[4]!) * r + 1)
  );
}
